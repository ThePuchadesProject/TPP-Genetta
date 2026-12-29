import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { M3uChannel, M3uPlaylist, M3uStatePayload } from '../shared/types.js';
import { validateServiceUrl } from './security.js';

export const MAX_M3U_BYTES = 8 * 1024 * 1024;
export const MAX_M3U_CHANNELS = 5000;
export const MAX_PLAYLISTS_PER_PROFILE = 12;

const SAFE_PROFILE_ID_RE = /^[a-zA-Z0-9_-]+$/;
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

function cleanText(raw: string, maxLen: number): string {
  return raw.replace(CONTROL_CHARS_RE, '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function makeChannelId(url: string): string {
  return crypto.createHash('sha1').update(url).digest('hex').slice(0, 12);
}

function extractAttr(line: string, attrName: string): string {
  const escaped = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*"([^"]*)"`, 'i');
  const match = line.match(re);
  if (match) return match[1];
  const unquotedRe = new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*([^\\s,]+)`, 'i');
  const unquoted = line.match(unquotedRe);
  return unquoted ? unquoted[1] : '';
}

function extractExtInfTitle(line: string): string {
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      return line.slice(i + 1);
    }
  }
  return '';
}

function nameFromUrl(rawUrl: string, fallback: string): string {
  try {
    const u = new URL(rawUrl);
    const seg = u.pathname.split('/').filter(Boolean).pop();
    if (seg) {
      const decoded = decodeURIComponent(seg).replace(/\.(m3u8?|ts)$/i, '');
      const cleaned = cleanText(decoded, 120);
      if (cleaned) return cleaned;
    }
    return cleanText(u.hostname, 120) || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Parses an M3U/M3U8 playlist string or direct HLS manifest into safe HTTP(S) channels.
 * Rejects inputs larger than MAX_M3U_BYTES and drops non-HTTP(S) schemes.
 */
export function parseM3uContent(
  rawText: string,
  fallbackName: string,
  sourceUrl?: string,
): M3uChannel[] {
  if (Buffer.byteLength(rawText, 'utf-8') > MAX_M3U_BYTES) {
    throw new Error('m3u-too-large');
  }

  const text = rawText.replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/);

  const isHlsManifest =
    lines.some((line) => line.startsWith('#EXT-X-STREAM-INF')) ||
    lines.some((line) => line.startsWith('#EXT-X-TARGETDURATION'));

  if (isHlsManifest) {
    if (sourceUrl) {
      const checked = validateServiceUrl(sourceUrl);
      if (checked.ok && checked.url) {
        const cleanName =
          cleanText(fallbackName, 120) || nameFromUrl(checked.url, 'Live Stream');
        return [
          {
            id: makeChannelId(checked.url),
            name: cleanName,
            url: checked.url,
            group: '',
          },
        ];
      }
    }
    return [];
  }

  const channels: M3uChannel[] = [];
  const seenUrls = new Set<string>();

  let pendingName = '';
  let pendingGroup = '';
  let pendingTvgId = '';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const attrGroup = extractAttr(line, 'group-title');
      const attrTvgName = extractAttr(line, 'tvg-name');
      const attrTvgId = extractAttr(line, 'tvg-id');
      const titlePart = extractExtInfTitle(line);

      pendingName = cleanText(titlePart || attrTvgName, 120);
      pendingGroup = cleanText(attrGroup, 60);
      pendingTvgId = cleanText(attrTvgId, 80);
      continue;
    }

    if (line.startsWith('#EXTGRP:')) {
      const grp = cleanText(line.slice('#EXTGRP:'.length), 60);
      if (grp) pendingGroup = grp;
      continue;
    }

    if (line.startsWith('#')) {
      // Ignore #EXTM3U, #EXTVLCOPT, #KODIPROP, and other unknown directives.
      continue;
    }

    const checked = validateServiceUrl(line);
    if (!checked.ok || !checked.url) {
      pendingName = '';
      pendingGroup = '';
      pendingTvgId = '';
      continue;
    }

    const finalUrl = checked.url;
    if (!seenUrls.has(finalUrl)) {
      seenUrls.add(finalUrl);
      const fallbackChannelName = nameFromUrl(finalUrl, cleanText(fallbackName, 120) || 'Channel');
      const channel: M3uChannel = {
        id: makeChannelId(finalUrl),
        name: pendingName || fallbackChannelName,
        url: finalUrl,
        group: pendingGroup,
        ...(pendingTvgId ? { tvgId: pendingTvgId } : {}),
      };
      channels.push(channel);
      if (channels.length >= MAX_M3U_CHANNELS) {
        break;
      }
    }

    pendingName = '';
    pendingGroup = '';
    pendingTvgId = '';
  }

  return channels;
}

function getM3uFilePath(userDataDir: string, profileId: string): string | null {
  if (!SAFE_PROFILE_ID_RE.test(profileId)) return null;
  return path.join(userDataDir, 'm3u', `${profileId}.json`);
}

function sanitizePlaylist(raw: unknown): M3uPlaylist | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<M3uPlaylist>;
  if (typeof obj.id !== 'string' || !obj.id) return null;
  if (obj.sourceType !== 'file' && obj.sourceType !== 'url') return null;
  const name = typeof obj.name === 'string' ? cleanText(obj.name, 80) : '';
  if (!name) return null;

  let sourceUrl: string | undefined;
  if (obj.sourceType === 'url' && typeof obj.sourceUrl === 'string') {
    const checked = validateServiceUrl(obj.sourceUrl);
    if (checked.ok && checked.url) sourceUrl = checked.url;
  }

  const rawChannels = Array.isArray(obj.channels) ? obj.channels : [];
  const channels: M3uChannel[] = [];
  const seen = new Set<string>();
  for (const ch of rawChannels) {
    if (!ch || typeof ch !== 'object') continue;
    const item = ch as Partial<M3uChannel>;
    if (typeof item.url !== 'string') continue;
    const checked = validateServiceUrl(item.url);
    if (!checked.ok || !checked.url || seen.has(checked.url)) continue;
    seen.add(checked.url);
    const chName =
      typeof item.name === 'string'
        ? cleanText(item.name, 120)
        : nameFromUrl(checked.url, 'Channel');
    const group = typeof item.group === 'string' ? cleanText(item.group, 60) : '';
    const tvgId = typeof item.tvgId === 'string' ? cleanText(item.tvgId, 80) : '';
    channels.push({
      id: makeChannelId(checked.url),
      name: chName || 'Channel',
      url: checked.url,
      group,
      ...(tvgId ? { tvgId } : {}),
    });
    if (channels.length >= MAX_M3U_CHANNELS) break;
  }

  return {
    id: obj.id.slice(0, 64),
    name,
    sourceType: obj.sourceType,
    ...(sourceUrl ? { sourceUrl } : {}),
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : Date.now(),
    channels,
  };
}

export function loadProfileM3uState(
  userDataDir: string,
  profileId: string,
): M3uStatePayload {
  const filePath = getM3uFilePath(userDataDir, profileId);
  if (!filePath || !fs.existsSync(filePath)) {
    return { playlists: [], favoriteUrls: [] };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Partial<M3uStatePayload>;
    const playlists: M3uPlaylist[] = [];
    if (Array.isArray(raw.playlists)) {
      for (const p of raw.playlists) {
        const clean = sanitizePlaylist(p);
        if (clean) playlists.push(clean);
        if (playlists.length >= MAX_PLAYLISTS_PER_PROFILE) break;
      }
    }
    const favSet = new Set<string>();
    if (Array.isArray(raw.favoriteUrls)) {
      for (const u of raw.favoriteUrls) {
        if (typeof u !== 'string') continue;
        const checked = validateServiceUrl(u);
        if (checked.ok && checked.url) favSet.add(checked.url);
      }
    }
    return { playlists, favoriteUrls: Array.from(favSet) };
  } catch {
    return { playlists: [], favoriteUrls: [] };
  }
}

export function saveProfileM3uState(
  userDataDir: string,
  profileId: string,
  state: M3uStatePayload,
): void {
  const filePath = getM3uFilePath(userDataDir, profileId);
  if (!filePath) {
    throw new Error('invalid-profile-id');
  }
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const payload: M3uStatePayload = {
    playlists: state.playlists.slice(0, MAX_PLAYLISTS_PER_PROFILE),
    favoriteUrls: Array.from(new Set(state.favoriteUrls)),
  };
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

export function deleteProfileM3uState(userDataDir: string, profileId: string): void {
  const filePath = getM3uFilePath(userDataDir, profileId);
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore cleanup errors
  }
}
