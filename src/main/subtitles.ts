import fs from 'fs';
import path from 'path';
import type {
  LocaleCode,
  OnlineSubtitleResult,
  ParsedMediaQuery,
} from '../shared/types.js';
import { srtToWebVtt } from './localMedia.js';

const HASH_CHUNK_BYTES = 65536;
const MAX_SUBTITLE_DOWNLOAD_BYTES = 4 * 1024 * 1024;
const UINT64_MASK = 0xffffffffffffffffn;

const RELEASE_NOISE_RE =
  /\b(2160p|1080p|1080i|720p|480p|576p|4k|uhd|fhd|hd|bluray|blu-ray|bdrip|brrip|web-dl|webdl|webrip|web|hdrip|dvdrip|remux|x264|x265|h264|h265|h\.264|h\.265|hevc|av1|xvid|divx|10bit|8bit|hdr10\+|hdr10|hdr|dv|dovi|dolby|vision|atmos|ddp5?\.?1?|ddp|dd5\.?1?|dd5|dd2\.?0?|ac3|eac3|dts-hd|dts|truehd|aac|flac|opus|mp3|extended|remastered|directors\.?cut|director|unrated|theatrical|proper|repack|internal|multi|dual|vose|sub(?:s|bed)?|esp|spa|eng|latino|castellano|french|german|italian|portuguese|nf|amzn|dsnp|atvp|hmax|hulu|pcok|yts|rarbg|eztv|ettv|yify)\b/i;

export function parseMediaFilename(filename: string): ParsedMediaQuery {
  const withoutExt = path.basename(filename, path.extname(filename));
  const cleaned = withoutExt
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/[._]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return { query: withoutExt.trim(), isEpisode: false };
  }

  let season: number | undefined;
  let episode: number | undefined;
  let isEpisode = false;
  let titlePart = cleaned;

  const seMatch = cleaned.match(/\bS(\d{1,2})\s*E(\d{1,2})\b/i);
  const altMatch = !seMatch ? cleaned.match(/\b(\d{1,2})x(\d{2})\b/i) : null;
  const epMatch = seMatch ?? altMatch;

  if (epMatch && epMatch.index !== undefined) {
    isEpisode = true;
    season = Number(epMatch[1]);
    episode = Number(epMatch[2]);
    titlePart = cleaned.slice(0, epMatch.index).trim();
  }

  let year: number | undefined;
  const yearMatch = titlePart.match(/\b(19[2-9]\d|20[0-3]\d)\b/);
  if (yearMatch && yearMatch.index !== undefined && yearMatch.index > 0) {
    year = Number(yearMatch[1]);
    titlePart = titlePart.slice(0, yearMatch.index).trim();
  }

  const noiseMatch = titlePart.match(RELEASE_NOISE_RE);
  if (noiseMatch && noiseMatch.index !== undefined && noiseMatch.index > 0) {
    titlePart = titlePart.slice(0, noiseMatch.index).trim();
  }

  titlePart = titlePart
    .replace(/[()\-–—:]+$/g, '')
    .replace(/^[()\-–—:]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const finalQuery = titlePart || cleaned;
  return {
    query: finalQuery,
    ...(year ? { year } : {}),
    ...(isEpisode ? { season, episode, isEpisode: true } : { isEpisode: false }),
  };
}

export async function computeOpenSubtitlesHash(
  filePath: string,
): Promise<{ moviehash: string; fileSize: number } | null> {
  let handle: fs.promises.FileHandle | null = null;
  try {
    const stat = await fs.promises.stat(filePath);
    if (!stat.isFile() || stat.size < HASH_CHUNK_BYTES) {
      return null;
    }

    handle = await fs.promises.open(filePath, 'r');
    const head = Buffer.alloc(HASH_CHUNK_BYTES);
    const tail = Buffer.alloc(HASH_CHUNK_BYTES);
    const headRes = await handle.read(head, 0, HASH_CHUNK_BYTES, 0);
    const tailRes = await handle.read(
      tail,
      0,
      HASH_CHUNK_BYTES,
      stat.size - HASH_CHUNK_BYTES,
    );
    if (headRes.bytesRead < HASH_CHUNK_BYTES || tailRes.bytesRead < HASH_CHUNK_BYTES) {
      return null;
    }

    let hash = BigInt(stat.size) & UINT64_MASK;
    for (let offset = 0; offset < HASH_CHUNK_BYTES; offset += 8) {
      hash = (hash + head.readBigUInt64LE(offset)) & UINT64_MASK;
    }
    for (let offset = 0; offset < HASH_CHUNK_BYTES; offset += 8) {
      hash = (hash + tail.readBigUInt64LE(offset)) & UINT64_MASK;
    }

    return {
      moviehash: hash.toString(16).padStart(16, '0'),
      fileSize: stat.size,
    };
  } catch {
    return null;
  } finally {
    await handle?.close().catch(() => {});
  }
}

export function mapLocaleToSubtitleLang(locale: LocaleCode): string {
  switch (locale) {
    case 'es':
      return 'es';
    case 'ca':
    case 'ca-valencia':
      return 'ca';
    case 'eu':
      return 'eu';
    case 'gl':
      return 'gl';
    case 'en-US':
    case 'en-GB':
      return 'en';
    case 'fr':
      return 'fr';
    case 'de':
      return 'de';
    case 'it':
      return 'it';
    case 'pt':
      return 'pt-pt';
    case 'pt-BR':
      return 'pt-br';
    case 'nl':
      return 'nl';
    case 'ja':
      return 'ja';
    case 'ko':
      return 'ko';
    case 'zh-CN':
      return 'zh-cn';
    case 'pl':
      return 'pl';
    case 'ar':
      return 'ar';
    case 'ru':
      return 'ru';
    case 'tr':
      return 'tr';
    default:
      return 'en';
  }
}

const WEB_SUB_LANG_TO_OS_ORG: Record<string, string> = {
  all: 'all',
  es: 'spa',
  en: 'eng',
  ca: 'cat',
  eu: 'baq',
  gl: 'glg',
  fr: 'fre',
  de: 'ger',
  it: 'ita',
  'pt-pt': 'por',
  'pt-br': 'pob',
  nl: 'dut',
  ja: 'jpn',
  ko: 'kor',
  'zh-cn': 'chi',
  pl: 'pol',
  ar: 'ara',
  ru: 'rus',
  tr: 'tur',
};

export function buildWebSubtitleSearchUrl(query: string, language?: string): string {
  const normLang = (language ?? '').toLowerCase().replace(/[^a-z-]/g, '');
  const subLangId = WEB_SUB_LANG_TO_OS_ORG[normLang] ?? 'all';
  const clean = query.replace(/\s+/g, ' ').trim().slice(0, 100);
  if (!clean) {
    return `https://www.opensubtitles.org/en/search/sublanguageid-${subLangId}`;
  }
  const encoded = encodeURIComponent(clean).replace(/%20/g, '+');
  return `https://www.opensubtitles.org/en/search2/sublanguageid-${subLangId}/moviename-${encoded}`;
}

interface OpenSubtitlesSearchItem {
  attributes?: {
    language?: string;
    release?: string;
    download_count?: number;
    moviehash_match?: boolean;
    hearing_impaired?: boolean;
    fps?: number;
    files?: Array<{
      file_id?: number;
      file_name?: string;
    }>;
  };
}

export async function searchOpenSubtitles(opts: {
  apiKey: string;
  query: string;
  year?: number;
  season?: number;
  episode?: number;
  moviehash?: string;
  language?: string;
  appVersion: string;
}): Promise<{
  ok: boolean;
  results?: OnlineSubtitleResult[];
  error?: 'missing-key' | 'invalid-key' | 'rate-limited' | 'network-error';
}> {
  const apiKey = opts.apiKey.trim();
  if (!apiKey) {
    return { ok: false, error: 'missing-key' };
  }

  const params = new URLSearchParams();
  const cleanQuery = opts.query.trim();
  if (cleanQuery) params.set('query', cleanQuery);
  if (opts.moviehash && /^[0-9a-f]{16}$/i.test(opts.moviehash)) {
    params.set('moviehash', opts.moviehash.toLowerCase());
  }
  if (opts.language && opts.language !== 'all') {
    params.set('languages', opts.language.toLowerCase());
  }
  if (opts.year) params.set('year', String(opts.year));
  if (opts.season) params.set('season_number', String(opts.season));
  if (opts.episode) params.set('episode_number', String(opts.episode));
  params.set('order_by', 'download_count');
  params.set('order_direction', 'desc');

  try {
    const res = await fetch(
      `https://api.opensubtitles.com/api/v1/subtitles?${params.toString()}`,
      {
        headers: {
          'Api-Key': apiKey,
          'User-Agent': `TPPGenetta v${opts.appVersion}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(12_000),
      },
    );
    if (res.status === 401 || res.status === 403) {
      return { ok: false, error: 'invalid-key' };
    }
    if (res.status === 429) {
      return { ok: false, error: 'rate-limited' };
    }
    if (!res.ok) {
      return { ok: false, error: 'network-error' };
    }

    const json = (await res.json()) as { data?: unknown };
    const items = Array.isArray(json.data) ? (json.data as OpenSubtitlesSearchItem[]) : [];
    const results: OnlineSubtitleResult[] = [];
    for (const item of items) {
      const attr = item.attributes;
      const firstFile = attr?.files?.[0];
      if (!attr || !firstFile || typeof firstFile.file_id !== 'number') continue;
      results.push({
        fileId: firstFile.file_id,
        fileName: firstFile.file_name || attr.release || `subtitle-${firstFile.file_id}.srt`,
        release: attr.release || firstFile.file_name || '',
        language: (attr.language || '').toLowerCase(),
        downloadCount: typeof attr.download_count === 'number' ? attr.download_count : 0,
        hashMatch: Boolean(attr.moviehash_match),
        hearingImpaired: Boolean(attr.hearing_impaired),
        fps: typeof attr.fps === 'number' && attr.fps > 0 ? attr.fps : null,
      });
    }

    results.sort((a, b) => {
      if (a.hashMatch !== b.hashMatch) return a.hashMatch ? -1 : 1;
      return b.downloadCount - a.downloadCount;
    });

    return { ok: true, results: results.slice(0, 15) };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}

export function isTrustedSubtitleDownloadUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    // Reject bare IPv4 / IPv6 literals
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return false;
    return (
      host === 'opensubtitles.com' ||
      host.endsWith('.opensubtitles.com') ||
      host === 'opensubtitles.org' ||
      host.endsWith('.opensubtitles.org')
    );
  } catch {
    return false;
  }
}

export async function downloadOpenSubtitle(opts: {
  apiKey: string;
  fileId: number;
  appVersion: string;
}): Promise<{
  ok: boolean;
  name?: string;
  rawText?: string;
  vttText?: string;
  remaining?: number;
  error?:
    | 'missing-key'
    | 'invalid-key'
    | 'rate-limited'
    | 'network-error'
    | 'invalid-subtitle';
}> {
  const apiKey = opts.apiKey.trim();
  if (!apiKey) {
    return { ok: false, error: 'missing-key' };
  }
  if (!Number.isInteger(opts.fileId) || opts.fileId <= 0) {
    return { ok: false, error: 'invalid-subtitle' };
  }

  try {
    const res = await fetch('https://api.opensubtitles.com/api/v1/download', {
      method: 'POST',
      headers: {
        'Api-Key': apiKey,
        'User-Agent': `TPPGenetta v${opts.appVersion}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ file_id: opts.fileId }),
      signal: AbortSignal.timeout(12_000),
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, error: 'invalid-key' };
    }
    if (res.status === 406 || res.status === 429) {
      return { ok: false, error: 'rate-limited' };
    }
    if (!res.ok) {
      return { ok: false, error: 'network-error' };
    }

    const meta = (await res.json()) as {
      link?: string;
      file_name?: string;
      remaining?: number;
    };
    if (
      typeof meta.link !== 'string' ||
      !isTrustedSubtitleDownloadUrl(meta.link)
    ) {
      return { ok: false, error: 'invalid-subtitle' };
    }

    const subRes = await fetch(meta.link, {
      signal: AbortSignal.timeout(15_000),
    });
    if (!subRes.ok) {
      return { ok: false, error: 'network-error' };
    }
    const contentLength = Number(subRes.headers.get('content-length') || 0);
    if (contentLength > MAX_SUBTITLE_DOWNLOAD_BYTES) {
      return { ok: false, error: 'invalid-subtitle' };
    }
    const rawBuf = Buffer.from(await subRes.arrayBuffer());
    if (rawBuf.length === 0 || rawBuf.length > MAX_SUBTITLE_DOWNLOAD_BYTES) {
      return { ok: false, error: 'invalid-subtitle' };
    }
    const rawText = rawBuf.toString('utf-8');
    const vttText = srtToWebVtt(rawText);
    return {
      ok: true,
      name: typeof meta.file_name === 'string' && meta.file_name.trim()
        ? meta.file_name.trim()
        : `subtitle-${opts.fileId}.srt`,
      rawText,
      vttText,
      ...(typeof meta.remaining === 'number' ? { remaining: meta.remaining } : {}),
    };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}
