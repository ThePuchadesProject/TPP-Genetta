import { execFile, spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { promisify } from 'util';
import type {
  LocalEmbeddedAudioTrack,
  LocalEmbeddedSubtitleTrack,
  LocalMediaItem,
  LocalMediaProbeResult,
} from '../shared/types.js';

const execFileAsync = promisify(execFile);

const CHROMIUM_AUDIO_CODECS = new Set([
  'aac',
  'opus',
  'vorbis',
  'mp3',
  'flac',
  'pcm_s16le',
  'pcm_s24le',
  'pcm_f32le',
  'pcm_u8',
]);

const EXTRACTABLE_SUB_CODECS = new Set([
  'subrip',
  'srt',
  'ass',
  'ssa',
  'webvtt',
  'mov_text',
  'text',
]);

const extractedSubtitleCache = new Map<string, string>();

export const VIDEO_EXTENSIONS = new Set(['.mp4', '.m4v', '.webm', '.mkv', '.mov']);
export const AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.flac',
  '.ogg',
  '.opus',
  '.wav',
  '.m4a',
  '.aac',
]);
export const SUBTITLE_EXTENSIONS = new Set(['.srt', '.vtt']);

const MAX_SUBTITLE_BYTES = 4 * 1024 * 1024;
const MAX_FOLDER_ITEMS = 500;
const MAX_LOCAL_PROGRESS_ENTRIES = 200;
const SAFE_PROFILE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

type LocalProgressEntry = {
  positionSec: number;
  durationSec: number;
  updatedAt: number;
};

type LocalProgressMap = Record<string, LocalProgressEntry>;

const tokenToFile = new Map<string, string>();
const fileToToken = new Map<string, string>();

function getLocalProgressFilePath(userDataDir: string, profileId: string): string | null {
  if (!SAFE_PROFILE_ID_RE.test(profileId)) return null;
  return path.join(userDataDir, `local-progress-${profileId}.json`);
}

function getLocalFileProgressKey(filePath: string): string {
  return crypto.createHash('sha256').update(filePath).digest('hex').slice(0, 32);
}

function readLocalProgressMap(filePath: string): LocalProgressMap {
  try {
    if (!fs.existsSync(filePath)) return {};
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as unknown;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out: LocalProgressMap = {};
    for (const [k, val] of Object.entries(raw as Record<string, unknown>)) {
      if (!/^[a-f0-9]{32}$/.test(k) || !val || typeof val !== 'object') continue;
      const entry = val as Record<string, unknown>;
      const positionSec = Number(entry.positionSec);
      const durationSec = Number(entry.durationSec);
      const updatedAt = Number(entry.updatedAt);
      if (
        !Number.isFinite(positionSec) ||
        positionSec < 0 ||
        !Number.isFinite(durationSec) ||
        durationSec < 0
      ) {
        continue;
      }
      out[k] = {
        positionSec,
        durationSec,
        updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function findSidecarSubtitleForToken(
  token: string,
  preferredLang?: string,
): { name: string; vttText: string } | null {
  const mediaPath = resolveLocalMediaToken(token);
  if (!mediaPath) return null;
  const dir = path.dirname(mediaPath);
  const base = path.basename(mediaPath, path.extname(mediaPath));
  const baseLower = base.toLowerCase();
  const langCode = (preferredLang ?? '')
    .trim()
    .toLowerCase()
    .split(/[-_]/)[0];

  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }

  const candidates: Array<{ name: string; fullPath: string; score: number }> = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!SUBTITLE_EXTENSIONS.has(ext)) continue;
    const nameLower = entry.name.toLowerCase();
    if (!nameLower.startsWith(`${baseLower}.`)) continue;
    const middle = nameLower.slice(baseLower.length + 1, nameLower.length - ext.length);
    let score = 10;
    if (middle === '') {
      // Exact match: movie.vtt / movie.srt
      score = ext === '.vtt' ? 100 : 95;
    } else if (
      langCode &&
      (middle === langCode ||
        middle.startsWith(`${langCode}.`) ||
        middle.startsWith(`${langCode}-`) ||
        middle.startsWith(`${langCode}_`))
    ) {
      score = ext === '.vtt' ? 85 : 80;
    } else if (ext === '.vtt') {
      score = 15;
    }
    candidates.push({
      name: entry.name,
      fullPath: path.join(dir, entry.name),
      score,
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  for (const cand of candidates) {
    const loaded = loadSubtitleFile(cand.fullPath);
    if (loaded) return loaded;
  }
  return null;
}

export function loadLocalPlaybackPosition(
  userDataDir: string,
  profileId: string,
  token: string,
): number | null {
  const mediaPath = resolveLocalMediaToken(token);
  const progressFile = getLocalProgressFilePath(userDataDir, profileId);
  if (!mediaPath || !progressFile) return null;
  const map = readLocalProgressMap(progressFile);
  const entry = map[getLocalFileProgressKey(mediaPath)];
  if (!entry) return null;
  if (entry.positionSec < 10) return null;
  if (entry.durationSec > 0 && entry.positionSec >= entry.durationSec * 0.95) {
    return null;
  }
  return entry.positionSec;
}

export function saveLocalPlaybackPosition(
  userDataDir: string,
  profileId: string,
  token: string,
  positionSec: number,
  durationSec: number,
): void {
  const mediaPath = resolveLocalMediaToken(token);
  const progressFile = getLocalProgressFilePath(userDataDir, profileId);
  if (!mediaPath || !progressFile) return;
  if (!Number.isFinite(positionSec) || positionSec < 0) return;
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  const map = readLocalProgressMap(progressFile);
  const key = getLocalFileProgressKey(mediaPath);

  if (positionSec < 10 || (safeDuration > 0 && positionSec >= safeDuration * 0.95)) {
    if (!map[key]) return;
    delete map[key];
  } else {
    map[key] = {
      positionSec,
      durationSec: safeDuration,
      updatedAt: Date.now(),
    };
  }

  const trimmedEntries = Object.entries(map)
    .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
    .slice(0, MAX_LOCAL_PROGRESS_ENTRIES);
  const nextMap: LocalProgressMap = {};
  for (const [k, v] of trimmedEntries) {
    nextMap[k] = v;
  }

  try {
    fs.mkdirSync(path.dirname(progressFile), { recursive: true });
    const tmpFile = `${progressFile}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(nextMap, null, 2), 'utf-8');
    fs.renameSync(tmpFile, progressFile);
  } catch {
    // Ignore non-fatal progress persistence errors
  }
}

export function getMimeForExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case '.mp4':
    case '.m4v':
      return 'video/mp4';
    case '.webm':
      return 'video/webm';
    case '.mkv':
      return 'video/x-matroska';
    case '.mov':
      return 'video/quicktime';
    case '.mp3':
      return 'audio/mpeg';
    case '.flac':
      return 'audio/flac';
    case '.ogg':
    case '.opus':
      return 'audio/ogg';
    case '.wav':
      return 'audio/wav';
    case '.m4a':
      return 'audio/mp4';
    case '.aac':
      return 'audio/aac';
    default:
      return 'application/octet-stream';
  }
}

export function srtToWebVtt(raw: string): string {
  const clean = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (/^\s*WEBVTT\b/.test(clean)) {
    return clean;
  }
  const converted = clean.replace(
    /(\d{2}:\d{2}:\d{2}),(\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}),(\d{3})/g,
    '$1.$2.$3',
  );
  return `WEBVTT\n\n${converted}`;
}

export function loadSubtitleFile(
  filePath: string,
): { name: string; vttText: string } | null {
  try {
    const ext = path.extname(filePath).toLowerCase();
    if (!SUBTITLE_EXTENSIONS.has(ext)) return null;
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size === 0 || stat.size > MAX_SUBTITLE_BYTES) {
      return null;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return {
      name: path.basename(filePath),
      vttText: srtToWebVtt(raw),
    };
  } catch {
    return null;
  }
}

function findSiblingSubtitle(mediaPath: string): { name: string; vttText: string } | null {
  const dir = path.dirname(mediaPath);
  const base = path.basename(mediaPath, path.extname(mediaPath));
  for (const subExt of ['.vtt', '.srt']) {
    const candidate = path.join(dir, `${base}${subExt}`);
    if (fs.existsSync(candidate)) {
      const loaded = loadSubtitleFile(candidate);
      if (loaded) return loaded;
    }
  }
  return null;
}

export function registerLocalMediaFiles(filePaths: string[]): LocalMediaItem[] {
  const items: LocalMediaItem[] = [];
  for (const rawPath of filePaths) {
    if (typeof rawPath !== 'string' || !rawPath) continue;
    const resolved = path.resolve(rawPath);
    const ext = path.extname(resolved).toLowerCase();
    const kind: 'video' | 'audio' | null = VIDEO_EXTENSIONS.has(ext)
      ? 'video'
      : AUDIO_EXTENSIONS.has(ext)
        ? 'audio'
        : null;
    if (!kind) continue;

    let stat: fs.Stats;
    try {
      stat = fs.statSync(resolved);
      if (!stat.isFile()) continue;
    } catch {
      continue;
    }

    let token = fileToToken.get(resolved);
    if (!token) {
      token = crypto.randomUUID();
      fileToToken.set(resolved, token);
      tokenToFile.set(token, resolved);
    }

    const sub = kind === 'video' ? findSiblingSubtitle(resolved) : null;
    items.push({
      id: token,
      name: path.basename(resolved),
      ext: ext.replace(/^\./, '').toUpperCase(),
      kind,
      mediaUrl: `genetta-media://file/${token}`,
      sizeBytes: stat.size,
      ...(sub ? { autoSubtitleName: sub.name, autoSubtitleVtt: sub.vttText } : {}),
    });
  }
  return items;
}

export function scanFolderForLocalMedia(folderPath: string): LocalMediaItem[] {
  try {
    const resolvedDir = path.resolve(folderPath);
    const entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
    const files = entries
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
      .map((name) => path.join(resolvedDir, name));
    return registerLocalMediaFiles(files).slice(0, MAX_FOLDER_ITEMS);
  } catch {
    return [];
  }
}

export function resolveLocalMediaToken(token: string): string | null {
  if (!token || !/^[a-zA-Z0-9-]+$/.test(token)) return null;
  return tokenToFile.get(token) ?? null;
}

export function clearLocalMediaTokens(): void {
  tokenToFile.clear();
  fileToToken.clear();
  extractedSubtitleCache.clear();
}

type FfprobeStream = {
  index?: number;
  codec_type?: string;
  codec_name?: string;
  channels?: number;
  disposition?: {
    default?: number;
    forced?: number;
  };
  tags?: Record<string, string | undefined>;
}

function getTagInsensitive(
  tags: Record<string, string | undefined> | undefined,
  key: string,
): string {
  if (!tags) return '';
  if (typeof tags[key] === 'string') return tags[key]!.trim();
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(tags)) {
    if (k.toLowerCase() === lower && typeof v === 'string') return v.trim();
  }
  return '';
}

export async function probeLocalMediaTracks(
  token: string,
): Promise<LocalMediaProbeResult> {
  const filePath = resolveLocalMediaToken(token);
  if (!filePath) {
    return { ffprobeAvailable: false, audioTracks: [], subtitleTracks: [] };
  }

  let stdout = '';
  try {
    const res = await execFileAsync(
      'ffprobe',
      ['-v', 'quiet', '-print_format', 'json', '-show_streams', filePath],
      { timeout: 6000, maxBuffer: 2 * 1024 * 1024 },
    );
    stdout = res.stdout;
  } catch {
    return { ffprobeAvailable: false, audioTracks: [], subtitleTracks: [] };
  }

  let streams: FfprobeStream[] = [];
  try {
    const parsed = JSON.parse(stdout) as { streams?: unknown };
    if (Array.isArray(parsed.streams)) {
      streams = parsed.streams as FfprobeStream[];
    }
  } catch {
    return { ffprobeAvailable: true, audioTracks: [], subtitleTracks: [] };
  }

  const audioTracks: LocalEmbeddedAudioTrack[] = [];
  const subtitleTracks: LocalEmbeddedSubtitleTrack[] = [];
  let audioOrder = 0;
  let subOrder = 0;

  for (const stream of streams) {
    const streamIndex = typeof stream.index === 'number' ? stream.index : -1;
    if (streamIndex < 0) continue;
    const codec = (stream.codec_name ?? '').toLowerCase();
    const language = getTagInsensitive(stream.tags, 'language');
    const title = getTagInsensitive(stream.tags, 'title');
    const isDefault = stream.disposition?.default === 1;
    const isForced = stream.disposition?.forced === 1;

    if (stream.codec_type === 'audio') {
      audioTracks.push({
        streamIndex,
        audioOrder: audioOrder++,
        codec,
        language,
        title,
        channels: typeof stream.channels === 'number' ? stream.channels : 0,
        isDefault,
        chromiumSupported: CHROMIUM_AUDIO_CODECS.has(codec),
      });
    } else if (stream.codec_type === 'subtitle') {
      subtitleTracks.push({
        streamIndex,
        subOrder: subOrder++,
        codec,
        language,
        title,
        isDefault,
        isForced,
        extractable: EXTRACTABLE_SUB_CODECS.has(codec),
      });
    }
  }

  return { ffprobeAvailable: true, audioTracks, subtitleTracks };
}

export async function extractEmbeddedSubtitle(
  token: string,
  streamIndex: number,
): Promise<{ ok: boolean; vttText?: string; error?: string }> {
  const filePath = resolveLocalMediaToken(token);
  if (
    !filePath ||
    !Number.isInteger(streamIndex) ||
    streamIndex < 0 ||
    streamIndex > 256
  ) {
    return { ok: false, error: 'invalid-stream' };
  }

  const cacheKey = `${token}:${streamIndex}`;
  const cached = extractedSubtitleCache.get(cacheKey);
  if (cached) {
    return { ok: true, vttText: cached };
  }

  try {
    const res = await execFileAsync(
      'ffmpeg',
      ['-nostdin', '-v', 'error', '-i', filePath, '-map', `0:${streamIndex}`, '-f', 'webvtt', 'pipe:1'],
      { timeout: 25_000, maxBuffer: 8 * 1024 * 1024 },
    );
    const raw = res.stdout;
    if (!raw || !raw.trim()) {
      return { ok: false, error: 'extract-failed' };
    }
    const vttText = srtToWebVtt(raw);
    extractedSubtitleCache.set(cacheKey, vttText);
    return { ok: true, vttText };
  } catch {
    return { ok: false, error: 'extract-failed' };
  }
}

export function saveSubtitleBesideToken(
  token: string,
  rawText: string,
  language?: string,
): { ok: boolean; savedName?: string; error?: string } {
  const filePath = resolveLocalMediaToken(token);
  if (!filePath || typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'not-found' };
  }
  if (Buffer.byteLength(rawText, 'utf-8') > MAX_SUBTITLE_BYTES) {
    return { ok: false, error: 'too-large' };
  }

  try {
    const dir = path.dirname(filePath);
    const base = path.basename(filePath, path.extname(filePath));
    const safeLang = (language ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '')
      .slice(0, 10);
    const isVtt = rawText.trimStart().startsWith('WEBVTT');
    const ext = isVtt ? '.vtt' : '.srt';
    const fileName = safeLang ? `${base}.${safeLang}${ext}` : `${base}${ext}`;
    const dest = path.join(dir, fileName);
    fs.writeFileSync(dest, rawText, { encoding: 'utf-8', mode: 0o600 });
    return { ok: true, savedName: fileName };
  } catch {
    return { ok: false, error: 'write-failed' };
  }
}

function handleTranscodedAudioRequest(url: URL): Response {
  const parts = url.pathname.replace(/^\/+/, '').split('/');
  if (parts.length !== 2) {
    return new Response('Bad Request', { status: 400 });
  }

  const token = parts[0];
  const streamIndexRaw = parts[1];
  if (!/^\d+$/.test(streamIndexRaw)) {
    return new Response('Bad Request', { status: 400 });
  }

  const streamIndex = Number(streamIndexRaw);
  if (!Number.isInteger(streamIndex) || streamIndex < 0 || streamIndex > 256) {
    return new Response('Bad Request', { status: 400 });
  }

  const startParam = url.searchParams.get('t') ?? '0';
  const startSeconds = Number(startParam);
  if (!Number.isFinite(startSeconds) || startSeconds < 0) {
    return new Response('Bad Request', { status: 400 });
  }

  const filePath = resolveLocalMediaToken(token);
  if (!filePath) {
    return new Response('Not Found', { status: 404 });
  }

  const ffmpegArgs = [
    '-nostdin',
    '-v',
    'error',
    '-ss',
    startSeconds.toFixed(2),
    '-i',
    filePath,
    '-vn',
    '-map',
    `0:${streamIndex}`,
    '-ac',
    '2',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-f',
    'adts',
    'pipe:1',
  ];

  // Stream transcoded AAC ADTS so Chromium can play AC-3, E-AC-3, and DTS tracks.
  const ffmpegProcess = spawn('ffmpeg', ffmpegArgs, {
    stdio: ['ignore', 'pipe', 'ignore'],
  });

  let streamClosed = false;
  const stopFfmpeg = () => {
    if (ffmpegProcess.exitCode === null && !ffmpegProcess.killed) {
      ffmpegProcess.kill('SIGTERM');
    }
  };

  const audioStream = new ReadableStream<Uint8Array>({
    start(controller) {
      ffmpegProcess.stdout.on('data', (chunk: Buffer) => {
        if (streamClosed) return;
        try {
          controller.enqueue(new Uint8Array(chunk));
        } catch {
          streamClosed = true;
          stopFfmpeg();
        }
      });

      ffmpegProcess.stdout.on('end', () => {
        if (streamClosed) return;
        streamClosed = true;
        try {
          controller.close();
        } catch {
          // Stream was already cancelled or closed by the renderer.
        }
      });

      ffmpegProcess.on('error', () => {
        if (streamClosed) return;
        streamClosed = true;
        try {
          controller.error(new Error('ffmpeg-spawn-failed'));
        } catch {
          // Ignore if already closed.
        }
      });

      ffmpegProcess.on('close', () => {
        if (streamClosed) return;
        streamClosed = true;
        try {
          controller.close();
        } catch {
          // Ignore if already closed.
        }
      });
    },
    cancel() {
      streamClosed = true;
      stopFfmpeg();
    },
  });

  return new Response(audioStream, {
    status: 200,
    headers: {
      'Content-Type': 'audio/aac',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

export function handleLocalMediaRequest(request: Request): Response {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Range',
      },
    });
  }

  let token = '';
  try {
    const u = new URL(request.url);
    if (u.protocol !== 'genetta-media:') {
      return new Response('Forbidden', { status: 403 });
    }
    if (u.hostname === 'audio') {
      return handleTranscodedAudioRequest(u);
    }
    if (u.hostname !== 'file') {
      return new Response('Forbidden', { status: 403 });
    }
    token = u.pathname.replace(/^\/+/, '');
  } catch {
    return new Response('Bad Request', { status: 400 });
  }

  const filePath = resolveLocalMediaToken(token);
  if (!filePath) {
    return new Response('Not Found', { status: 404 });
  }

  let stat: fs.Stats;
  try {
    stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      return new Response('Not Found', { status: 404 });
    }
  } catch {
    return new Response('Not Found', { status: 404 });
  }

  const totalSize = stat.size;
  const contentType = getMimeForExt(path.extname(filePath));
  const rangeHeader = request.headers.get('range');

  if (rangeHeader) {
    const match = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
    if (!match) {
      return new Response('Range Not Satisfiable', {
        status: 416,
        headers: { 'Content-Range': `bytes */${totalSize}` },
      });
    }
    const start = match[1] ? parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(parseInt(match[2], 10), totalSize - 1) : totalSize - 1;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= totalSize) {
      return new Response('Range Not Satisfiable', {
        status: 416,
        headers: { 'Content-Range': `bytes */${totalSize}` },
      });
    }
    const chunkSize = end - start + 1;
    const nodeStream = fs.createReadStream(filePath, { start, end });
    // Node's Readable.toWeb type differs from DOM ReadableStream<Uint8Array> in strict TS.
    const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream<Uint8Array>;
    return new Response(webStream, {
      status: 206,
      headers: {
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(chunkSize),
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*',
      },
    });
  }

  const nodeStream = fs.createReadStream(filePath);
  // Node's Readable.toWeb type differs from DOM ReadableStream<Uint8Array> in strict TS.
  const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream<Uint8Array>;
  return new Response(webStream, {
    status: 200,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Length': String(totalSize),
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
    },
  });
}
