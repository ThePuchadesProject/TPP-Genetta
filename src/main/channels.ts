import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  cleanGroupLabel,
  normalizeGroupKey,
  resolveCanonicalGroup,
} from '../shared/channelGroups.js';
import type {
  YtChannel,
  YtChannelsStatePayload,
  YtFeedVideo,
  YtGroup,
  YtHistoryEntry,
} from '../shared/types.js';

export const MAX_YT_CHANNELS = 150;
export const MAX_YT_GROUPS = 40;
export const MAX_YT_SEARCH_HISTORY = 30;
export const MAX_YT_CACHED_VIDEOS = 800;
const MAX_CACHED_PER_CHANNEL = 40;
export const MAX_YT_WATCH_LATER = 200;
export const MAX_YT_HISTORY = 200;
export const MAX_FEED_BYTES = 512 * 1024;
export const MAX_PAGE_BYTES = 4 * 1024 * 1024;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

const CHANNEL_ID_RE = /^UC[a-zA-Z0-9_-]{20,26}$/;
const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const SAFE_PROFILE_ID_RE = /^[a-zA-Z0-9_-]+$/;
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

export type FetchLike = (
  url: string,
  init?: RequestInit,
) => Promise<Response>;

function cleanText(raw: string, maxLen: number): string {
  return raw
    .replace(CONTROL_CHARS_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function isValidChannelId(id: string): boolean {
  return CHANNEL_ID_RE.test(id);
}

export function normalizeChannelId(raw: string): string | null {
  const trimmed = raw.trim();
  if (isValidChannelId(trimmed)) return trimmed;
  if (/^[a-zA-Z0-9_-]{20,26}$/.test(trimmed)) {
    const prefixed = `UC${trimmed}`;
    if (isValidChannelId(prefixed)) return prefixed;
  }
  return null;
}

export function isValidVideoId(id: string): boolean {
  return VIDEO_ID_RE.test(id);
}

export function isSafeChannelAvatarUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'yt3.googleusercontent.com' || host === 'yt3.ggpht.com';
  } catch {
    return false;
  }
}

export function emptyChannelsState(): YtChannelsStatePayload {
  return {
    channels: [],
    groups: [],
    videos: [],
    watchLater: [],
    history: [],
    searchHistory: [],
    hideShorts: false,
    lastRefreshedAt: null,
  };
}

export function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function getChannelsFilePath(userDataDir: string, profileId: string): string | null {
  if (!SAFE_PROFILE_ID_RE.test(profileId)) return null;
  return path.join(userDataDir, `channels-${profileId}.json`);
}

function sanitizeVideo(raw: unknown): YtFeedVideo | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  const videoId = typeof v.videoId === 'string' ? v.videoId.trim() : '';
  const channelId = typeof v.channelId === 'string' ? v.channelId.trim() : '';
  if (!isValidVideoId(videoId) || !isValidChannelId(channelId)) return null;
  const title = cleanText(typeof v.title === 'string' ? v.title : '', 200);
  const channelTitle = cleanText(
    typeof v.channelTitle === 'string' ? v.channelTitle : '',
    120,
  );
  const publishedAt =
    typeof v.publishedAt === 'number' && Number.isFinite(v.publishedAt)
      ? v.publishedAt
      : 0;
  const views =
    typeof v.views === 'number' && Number.isFinite(v.views) && v.views >= 0
      ? Math.floor(v.views)
      : undefined;
  return {
    videoId,
    channelId,
    channelTitle,
    title: title || videoId,
    publishedAt,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
    ...(views !== undefined ? { views } : {}),
  };
}

export function loadProfileChannelsState(
  userDataDir: string,
  profileId: string,
): YtChannelsStatePayload {
  const filePath = getChannelsFilePath(userDataDir, profileId);
  if (!filePath || !fs.existsSync(filePath)) return emptyChannelsState();
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Record<string, unknown>;
    const groups: YtGroup[] = [];
    const groupKeyToId = new Map<string, string>();
    const groupIdToName = new Map<string, string>();

    const ensureGroup = (rawName: string, preferredId?: string): YtGroup | null => {
      const cleaned = cleanGroupLabel(rawName);
      if (!cleaned) return null;
      const key = normalizeGroupKey(cleaned);
      const existingId = groupKeyToId.get(key);
      if (existingId) {
        return { id: existingId, name: groupIdToName.get(existingId) ?? cleaned };
      }
      if (groups.length >= MAX_YT_GROUPS) return null;
      const safeId =
        preferredId && /^[a-zA-Z0-9_-]{4,64}$/.test(preferredId) && !groupIdToName.has(preferredId)
          ? preferredId
          : crypto.randomUUID();
      const group: YtGroup = { id: safeId, name: cleaned };
      groups.push(group);
      groupKeyToId.set(key, safeId);
      groupIdToName.set(safeId, cleaned);
      return group;
    };

    if (Array.isArray(raw.groups)) {
      for (const item of raw.groups) {
        if (!item || typeof item !== 'object') continue;
        const g = item as Record<string, unknown>;
        if (typeof g.name !== 'string') continue;
        ensureGroup(g.name, typeof g.id === 'string' ? g.id : undefined);
      }
    }

    const channels: YtChannel[] = [];
    const seenCh = new Set<string>();
    const loadedGroups: string[] = [];
    if (Array.isArray(raw.channels)) {
      for (const item of raw.channels) {
        if (!item || typeof item !== 'object') continue;
        const c = item as Record<string, unknown>;
        const channelId = typeof c.channelId === 'string' ? c.channelId.trim() : '';
        if (!isValidChannelId(channelId) || seenCh.has(channelId)) continue;
        seenCh.add(channelId);
        const rawGroup = typeof c.group === 'string' ? c.group : '';
        const canonicalGroup = resolveCanonicalGroup(rawGroup, loadedGroups);
        if (canonicalGroup) {
          loadedGroups.push(canonicalGroup);
        }

        const groupIds: string[] = [];
        if (Array.isArray(c.groupIds)) {
          for (const gid of c.groupIds) {
            if (typeof gid === 'string' && groupIdToName.has(gid) && !groupIds.includes(gid)) {
              groupIds.push(gid);
            }
          }
        }
        // Auto-migrate legacy free-text `group` field into a real YtGroup entity.
        if (groupIds.length === 0 && canonicalGroup) {
          const migrated = ensureGroup(canonicalGroup);
          if (migrated) groupIds.push(migrated.id);
        }

        const primaryGroupName = groupIds.length > 0 ? groupIdToName.get(groupIds[0]) ?? '' : '';
        const avatarUrl = isSafeChannelAvatarUrl(c.avatarUrl) ? c.avatarUrl.trim() : undefined;

        channels.push({
          channelId,
          title: cleanText(typeof c.title === 'string' ? c.title : channelId, 120) || channelId,
          group: primaryGroupName,
          groupIds,
          ...(avatarUrl ? { avatarUrl } : {}),
          addedAt:
            typeof c.addedAt === 'number' && Number.isFinite(c.addedAt)
              ? c.addedAt
              : Date.now(),
          watchCount:
            typeof c.watchCount === 'number' && Number.isFinite(c.watchCount) && c.watchCount >= 0
              ? Math.floor(c.watchCount)
              : 0,
          ...(typeof c.lastWatchedAt === 'number' && Number.isFinite(c.lastWatchedAt)
            ? { lastWatchedAt: c.lastWatchedAt }
            : {}),
        });
        if (channels.length >= MAX_YT_CHANNELS) break;
      }
    }

    const videos: YtFeedVideo[] = [];
    const seenVid = new Set<string>();
    if (Array.isArray(raw.videos)) {
      for (const item of raw.videos) {
        const clean = sanitizeVideo(item);
        if (!clean || seenVid.has(clean.videoId)) continue;
        seenVid.add(clean.videoId);
        videos.push(clean);
        if (videos.length >= MAX_YT_CACHED_VIDEOS) break;
      }
    }

    const watchLater: YtFeedVideo[] = [];
    const seenWl = new Set<string>();
    if (Array.isArray(raw.watchLater)) {
      for (const item of raw.watchLater) {
        const clean = sanitizeVideo(item);
        if (!clean || seenWl.has(clean.videoId)) continue;
        seenWl.add(clean.videoId);
        watchLater.push(clean);
        if (watchLater.length >= MAX_YT_WATCH_LATER) break;
      }
    }

    const history: YtHistoryEntry[] = [];
    const seenHist = new Set<string>();
    if (Array.isArray(raw.history)) {
      for (const item of raw.history) {
        const clean = sanitizeVideo(item);
        if (!clean || seenHist.has(clean.videoId)) continue;
        seenHist.add(clean.videoId);
        const h = item as Record<string, unknown>;
        const rawAvatar =
          typeof h.channelAvatarUrl === 'string' ? h.channelAvatarUrl.trim() : '';
        history.push({
          videoId: clean.videoId,
          channelId: clean.channelId,
          channelTitle: clean.channelTitle,
          ...(rawAvatar && isSafeChannelAvatarUrl(rawAvatar)
            ? { channelAvatarUrl: rawAvatar }
            : {}),
          title: clean.title,
          thumbnailUrl: clean.thumbnailUrl,
          watchUrl: clean.watchUrl,
          watchedAt:
            typeof h.watchedAt === 'number' && Number.isFinite(h.watchedAt)
              ? h.watchedAt
              : Date.now(),
        });
        if (history.length >= MAX_YT_HISTORY) break;
      }
    }

    const searchHistory: string[] = [];
    const seenSearch = new Set<string>();
    if (Array.isArray(raw.searchHistory)) {
      for (const entry of raw.searchHistory) {
        if (typeof entry !== 'string') continue;
        const cleaned = cleanText(entry, 120);
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        if (seenSearch.has(key)) continue;
        seenSearch.add(key);
        searchHistory.push(cleaned);
        if (searchHistory.length >= MAX_YT_SEARCH_HISTORY) break;
      }
    }

    return {
      channels,
      groups,
      videos,
      watchLater,
      history,
      searchHistory,
      hideShorts: Boolean(raw.hideShorts),
      lastRefreshedAt:
        typeof raw.lastRefreshedAt === 'number' && Number.isFinite(raw.lastRefreshedAt)
          ? raw.lastRefreshedAt
          : null,
    };
  } catch {
    return emptyChannelsState();
  }
}

export function saveProfileChannelsState(
  userDataDir: string,
  profileId: string,
  state: YtChannelsStatePayload,
): void {
  const filePath = getChannelsFilePath(userDataDir, profileId);
  if (!filePath) return;
  const tmpPath = `${filePath}.tmp`;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), {
    encoding: 'utf-8',
    mode: 0o600,
  });
  fs.renameSync(tmpPath, filePath);
}

export function deleteProfileChannelsState(
  userDataDir: string,
  profileId: string,
): void {
  const filePath = getChannelsFilePath(userDataDir, profileId);
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // Ignore cleanup errors
  }
}

function extractTagText(block: string, tagName: string): string {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)</${escaped}>`, 'i');
  const m = block.match(re);
  if (!m) return '';
  return cleanText(decodeXmlEntities(m[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, '$1')), 250);
}

export function parseYouTubeAtomXml(
  xml: string,
  fallbackChannelId?: string,
): { channelId: string | null; channelTitle: string; videos: YtFeedVideo[] } {
  if (Buffer.byteLength(xml, 'utf-8') > MAX_FEED_BYTES) {
    throw new Error('feed-too-large');
  }

  const headerEnd = xml.indexOf('<entry>');
  const headerPart = headerEnd === -1 ? xml : xml.slice(0, headerEnd);

  let channelId: string | null =
    normalizeChannelId(extractTagText(headerPart, 'yt:channelId')) || null;
  if (!channelId && fallbackChannelId) {
    channelId = normalizeChannelId(fallbackChannelId);
  }
  const channelTitle = cleanText(extractTagText(headerPart, 'title'), 120);

  const videos: YtFeedVideo[] = [];
  const seen = new Set<string>();
  const entryRe = /<entry>([\s\S]*?)<\/entry>/gi;
  let match: RegExpExecArray | null;
  while ((match = entryRe.exec(xml)) !== null) {
    const entry = match[1];
    const videoId = extractTagText(entry, 'yt:videoId').trim();
    const entryChannelId =
      normalizeChannelId(extractTagText(entry, 'yt:channelId')) || channelId || '';
    if (!isValidVideoId(videoId) || !isValidChannelId(entryChannelId) || seen.has(videoId)) {
      continue;
    }
    seen.add(videoId);
    const title = cleanText(extractTagText(entry, 'title'), 200);
    const authorMatch = entry.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/i);
    const entryChannelTitle =
      cleanText(authorMatch ? decodeXmlEntities(authorMatch[1]) : '', 120) ||
      channelTitle ||
      entryChannelId;
    const publishedStr = extractTagText(entry, 'published');
    const publishedParsed = Date.parse(publishedStr);
    const publishedAt = Number.isFinite(publishedParsed) ? publishedParsed : Date.now();
    const viewsMatch = entry.match(/<media:statistics\b[^>]*\bviews="(\d+)"/i);
    const views = viewsMatch ? Number.parseInt(viewsMatch[1], 10) : undefined;

    videos.push({
      videoId,
      channelId: entryChannelId,
      channelTitle: entryChannelTitle,
      title: title || videoId,
      publishedAt,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      ...(views !== undefined && Number.isFinite(views) ? { views } : {}),
    });
  }

  return {
    channelId: channelId && isValidChannelId(channelId) ? channelId : null,
    channelTitle,
    videos,
  };
}

async function readResponseTextCapped(res: Response, maxBytes: number): Promise<string> {
  const lenHeader = res.headers.get('content-length');
  if (lenHeader) {
    const parsedLen = Number.parseInt(lenHeader, 10);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      throw new Error('response-too-large');
    }
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) {
    throw new Error('response-too-large');
  }
  return buf.toString('utf-8');
}

async function readHtmlUntilChannelId(
  res: Response,
  maxBytes: number,
): Promise<{ channelId: string | null; channelTitle: string; avatarUrl?: string }> {
  const reader = res.body?.getReader?.();
  if (!reader) {
    const html = await readResponseTextCapped(res, maxBytes);
    return extractChannelIdFromYouTubeHtml(html);
  }
  const decoder = new TextDecoder('utf-8');
  let received = 0;
  let accumulated = '';
  let lastCheckedLen = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      received += value.byteLength;
      if (received > maxBytes) {
        await reader.cancel().catch(() => {});
        break;
      }
      accumulated += decoder.decode(value, { stream: true });
      // Check early once we've read enough for <head> / canonical / initial metadata
      if (accumulated.length - lastCheckedLen >= 32 * 1024) {
        lastCheckedLen = accumulated.length;
        const probe = extractChannelIdFromYouTubeHtml(accumulated);
        if (probe.channelId) {
          await reader.cancel().catch(() => {});
          return probe;
        }
      }
    }
  } finally {
    accumulated += decoder.decode();
  }
  return extractChannelIdFromYouTubeHtml(accumulated);
}

export async function fetchChannelFeed(
  fetchFn: FetchLike,
  channelId: string,
  hideShorts: boolean,
): Promise<{ channelId: string; channelTitle: string; videos: YtFeedVideo[] }> {
  if (!isValidChannelId(channelId)) {
    throw new Error('invalid-channel-id');
  }

  const urls: string[] = [];
  if (hideShorts) {
    urls.push(
      `https://www.youtube.com/feeds/videos.xml?playlist_id=UULF${channelId.slice(2)}`,
    );
  }
  urls.push(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);

  let lastErr: unknown = new Error('feed-fetch-failed');
  for (const url of urls) {
    try {
      const res = await fetchFn(url, {
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        lastErr = new Error(`http-${res.status}`);
        continue;
      }
      const xml = await readResponseTextCapped(res, MAX_FEED_BYTES);
      const parsed = parseYouTubeAtomXml(xml, channelId);
      return {
        channelId: parsed.channelId ?? channelId,
        channelTitle: parsed.channelTitle || channelId,
        videos: parsed.videos,
      };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

export function extractChannelIdFromYouTubeHtml(html: string): {
  channelId: string | null;
  channelTitle: string;
  avatarUrl?: string;
} {
  let channelId: string | null = null;
  const patterns = [
    /<meta\s+itemprop="channelId"\s+content="(UC[a-zA-Z0-9_-]{20,26})"/i,
    /<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{20,26})"/i,
    /"externalId"\s*:\s*"(UC[a-zA-Z0-9_-]{20,26})"/,
    /"channelId"\s*:\s*"(UC[a-zA-Z0-9_-]{20,26})"/,
    /"browseId"\s*:\s*"(UC[a-zA-Z0-9_-]{20,26})"/,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && isValidChannelId(m[1])) {
      channelId = m[1];
      break;
    }
  }
  let channelTitle = '';
  const ogTitle = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
  if (ogTitle) {
    channelTitle = cleanText(decodeXmlEntities(ogTitle[1]), 120);
  }
  let avatarUrl: string | undefined;
  const ogImage = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
  if (ogImage) {
    const candidate = decodeXmlEntities(ogImage[1]).trim();
    if (isSafeChannelAvatarUrl(candidate)) {
      avatarUrl = candidate;
    }
  }
  return { channelId, channelTitle, ...(avatarUrl ? { avatarUrl } : {}) };
}

export async function fetchChannelAvatar(
  fetchFn: FetchLike,
  channelId: string,
): Promise<string | undefined> {
  if (!isValidChannelId(channelId)) return undefined;
  try {
    const res = await fetchFn(`https://www.youtube.com/channel/${channelId}`, {
      signal: AbortSignal.timeout(8000),
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) return undefined;
    const html = await readHtmlUntilChannelId(res, MAX_PAGE_BYTES);
    return html.avatarUrl;
  } catch {
    return undefined;
  }
}

export async function resolveYouTubeChannelInput(
  fetchFn: FetchLike,
  rawInput: string,
  hideShorts: boolean,
): Promise<{
  channelId: string;
  channelTitle: string;
  avatarUrl?: string;
  videos: YtFeedVideo[];
}> {
  const input = rawInput.trim();
  if (!input) throw new Error('empty-input');

  // 1. Direct channel ID
  if (isValidChannelId(input)) {
    const [feed, avatarUrl] = await Promise.all([
      fetchChannelFeed(fetchFn, input, hideShorts),
      fetchChannelAvatar(fetchFn, input),
    ]);
    return { ...feed, ...(avatarUrl ? { avatarUrl } : {}) };
  }

  // Build candidate YouTube HTTPS URL
  let targetUrl: URL | null = null;
  if (/^@[a-zA-Z0-9._-]{2,64}$/.test(input)) {
    targetUrl = new URL(`https://www.youtube.com/${input}`);
  } else {
    const withProto = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    try {
      const parsed = new URL(withProto);
      if (parsed.protocol === 'https:' && ALLOWED_YT_HOSTS.has(parsed.hostname.toLowerCase())) {
        targetUrl = parsed;
      }
    } catch {
      targetUrl = null;
    }
  }

  if (!targetUrl) {
    throw new Error('invalid-channel-url');
  }

  // 2. Rewrite youtu.be/<id> short links to canonical watch URL
  if (targetUrl.hostname.toLowerCase() === 'youtu.be') {
    const vid = targetUrl.pathname.replace(/^\/+/, '').split('/')[0];
    if (isValidVideoId(vid)) {
      targetUrl = new URL(`https://www.youtube.com/watch?v=${vid}`);
    } else {
      throw new Error('invalid-channel-url');
    }
  }

  // 3. Direct /channel/UC... URL
  const chMatch = targetUrl.pathname.match(/^\/channel\/(UC[a-zA-Z0-9_-]{20,26})(?:\/|$)/);
  if (chMatch && isValidChannelId(chMatch[1])) {
    const [feed, avatarUrl] = await Promise.all([
      fetchChannelFeed(fetchFn, chMatch[1], hideShorts),
      fetchChannelAvatar(fetchFn, chMatch[1]),
    ]);
    return { ...feed, ...(avatarUrl ? { avatarUrl } : {}) };
  }

  // 4. Resolve @handle / /c/ / /user/ / /watch?v=... via official YouTube HTTPS page
  const res = await fetchFn(targetUrl.toString(), {
    signal: AbortSignal.timeout(10000),
    headers: {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
  if (!res.ok) {
    throw new Error('resolve-failed');
  }
  const extracted = await readHtmlUntilChannelId(res, MAX_PAGE_BYTES);
  if (!extracted.channelId) {
    throw new Error('channel-not-found');
  }
  const feed = await fetchChannelFeed(fetchFn, extracted.channelId, hideShorts);
  return {
    channelId: feed.channelId,
    channelTitle: feed.channelTitle || extracted.channelTitle || feed.channelId,
    ...(extracted.avatarUrl ? { avatarUrl: extracted.avatarUrl } : {}),
    videos: feed.videos,
  };
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let curr = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          curr += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        curr += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(curr);
      curr = '';
    } else {
      curr += ch;
    }
  }
  fields.push(curr);
  return fields;
}

export function parseSubscriptionsImport(
  rawText: string,
): Array<{ channelId: string; title: string }> {
  if (Buffer.byteLength(rawText, 'utf-8') > MAX_IMPORT_BYTES) {
    throw new Error('import-too-large');
  }
  const text = rawText.replace(/^\uFEFF/, '');
  const results: Array<{ channelId: string; title: string }> = [];
  const seen = new Set<string>();

  const pushChannel = (channelId: string, title: string) => {
    const cleanId = channelId.trim();
    if (!isValidChannelId(cleanId) || seen.has(cleanId)) return;
    seen.add(cleanId);
    results.push({
      channelId: cleanId,
      title: cleanText(title, 120) || cleanId,
    });
  };

  // Detect OPML / XML format
  if (/<opml\b/i.test(text) || /<outline\b/i.test(text)) {
    const outlineRe = /<outline\b([^>]*?)\/?>/gi;
    let m: RegExpExecArray | null;
    while ((m = outlineRe.exec(text)) !== null) {
      const attrs = m[1];
      const xmlUrlMatch = attrs.match(/\bxmlUrl="([^"]+)"/i);
      if (!xmlUrlMatch) continue;
      const xmlUrl = decodeXmlEntities(xmlUrlMatch[1]);
      const idMatch = xmlUrl.match(/channel_id=(UC[a-zA-Z0-9_-]{20,26})/);
      if (!idMatch) continue;
      const titleMatch = attrs.match(/\btitle="([^"]*)"/i) ?? attrs.match(/\btext="([^"]*)"/i);
      const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : idMatch[1];
      pushChannel(idMatch[1], title);
      if (results.length >= MAX_YT_CHANNELS) break;
    }
    return results;
  }

  // Parse Google Takeout subscriptions.csv
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = parseCsvLine(line);
    if (cols.length === 0) continue;

    // Skip header row
    if (i === 0 && /channel\s*id/i.test(cols[0])) continue;

    let channelId = '';
    if (isValidChannelId(cols[0].trim())) {
      channelId = cols[0].trim();
    } else if (cols[1]) {
      const m = cols[1].match(/channel\/(UC[a-zA-Z0-9_-]{20,26})/);
      if (m) channelId = m[1];
    }
    if (!channelId) continue;

    const title = cols[2] ?? cols[1] ?? channelId;
    pushChannel(channelId, title);
    if (results.length >= MAX_YT_CHANNELS) break;
  }

  return results;
}

export async function refreshAllChannelFeeds(
  fetchFn: FetchLike,
  state: YtChannelsStatePayload,
): Promise<YtChannelsStatePayload> {
  if (state.channels.length === 0) {
    return { ...state, videos: [], lastRefreshedAt: Date.now() };
  }

  const prevVideosByChannel = new Map<string, YtFeedVideo[]>();
  for (const v of state.videos) {
    const list = prevVideosByChannel.get(v.channelId) ?? [];
    list.push(v);
    prevVideosByChannel.set(v.channelId, list);
  }

  const collected: YtFeedVideo[] = [];
  const updatedChannels = state.channels.map((c) => ({ ...c }));
  const concurrency = 6;
  let nextIdx = 0;

  async function worker(): Promise<void> {
    while (nextIdx < updatedChannels.length) {
      const idx = nextIdx++;
      const ch = updatedChannels[idx];
      try {
        const feed = await fetchChannelFeed(fetchFn, ch.channelId, state.hideShorts);
        if (feed.channelTitle && (!ch.title || ch.title === ch.channelId)) {
          ch.title = feed.channelTitle;
        }
        if (!ch.avatarUrl) {
          const avatarUrl = await fetchChannelAvatar(fetchFn, ch.channelId);
          if (avatarUrl) ch.avatarUrl = avatarUrl;
        }
        // Merge fresh RSS entries with older cached entries so history grows beyond 15 videos.
        const mergedForChannel: YtFeedVideo[] = [];
        const seenForChannel = new Set<string>();
        for (const v of feed.videos) {
          if (seenForChannel.has(v.videoId)) continue;
          seenForChannel.add(v.videoId);
          mergedForChannel.push({
            ...v,
            channelTitle: ch.title || v.channelTitle,
          });
        }
        const previousForChannel = prevVideosByChannel.get(ch.channelId) ?? [];
        for (const v of previousForChannel) {
          if (seenForChannel.has(v.videoId)) continue;
          seenForChannel.add(v.videoId);
          mergedForChannel.push({
            ...v,
            channelTitle: ch.title || v.channelTitle,
          });
        }
        mergedForChannel.sort((a, b) => b.publishedAt - a.publishedAt);
        collected.push(...mergedForChannel.slice(0, MAX_CACHED_PER_CHANNEL));
      } catch {
        // Keep previously cached videos for this channel on transient error
        const fallback = prevVideosByChannel.get(ch.channelId);
        if (fallback) {
          collected.push(...fallback);
        }
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, updatedChannels.length) },
    () => worker(),
  );
  await Promise.all(workers);

  const seenVid = new Set<string>();
  const deduped: YtFeedVideo[] = [];
  collected.sort((a, b) => b.publishedAt - a.publishedAt);
  for (const v of collected) {
    if (seenVid.has(v.videoId)) continue;
    seenVid.add(v.videoId);
    deduped.push(v);
    if (deduped.length >= MAX_YT_CACHED_VIDEOS) break;
  }

  return {
    ...state,
    channels: updatedChannels,
    videos: deduped,
    lastRefreshedAt: Date.now(),
  };
}

export function extractYouTubeVideoId(rawInput: string): string | null {
  const input = rawInput.trim();
  if (!input) return null;
  if (isValidVideoId(input)) return input;
  const withProto = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  try {
    const u = new URL(withProto);
    const host = u.hostname.toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      return isValidVideoId(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
      if (u.pathname === '/watch') {
        const v = u.searchParams.get('v') ?? '';
        return isValidVideoId(v) ? v : null;
      }
      const m = u.pathname.match(/^\/(?:shorts|live|embed)\/([a-zA-Z0-9_-]{11})(?:\/|$)/);
      if (m) return m[1];
    }
  } catch {
    return null;
  }
  return null;
}

export async function resolveYouTubeVideoMeta(
  fetchFn: FetchLike,
  rawInput: string,
): Promise<YtFeedVideo> {
  const videoId = extractYouTubeVideoId(rawInput);
  if (!videoId) throw new Error('invalid-video-url');

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  let title = videoId;
  let channelTitle = 'YouTube';
  let authorUrl = '';

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
    const res = await fetchFn(oembedUrl, { signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      const data = (await res.json()) as {
        title?: unknown;
        author_name?: unknown;
        author_url?: unknown;
      };
      if (typeof data.title === 'string' && data.title.trim()) {
        title = cleanText(data.title, 200);
      }
      if (typeof data.author_name === 'string' && data.author_name.trim()) {
        channelTitle = cleanText(data.author_name, 120);
      }
      if (typeof data.author_url === 'string' && data.author_url.trim()) {
        authorUrl = data.author_url.trim();
      }
    }
  } catch {
    // Fallback to watch page extraction below
  }

  let channelId = '';
  try {
    const targetToProbe = authorUrl && authorUrl.startsWith('https://www.youtube.com/')
      ? authorUrl
      : watchUrl;
    const pageRes = await fetchFn(targetToProbe, {
      signal: AbortSignal.timeout(10000),
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (pageRes.ok) {
      const extracted = await readHtmlUntilChannelId(pageRes, MAX_PAGE_BYTES);
      if (extracted.channelId) channelId = extracted.channelId;
      if (channelTitle === 'YouTube' && extracted.channelTitle) {
        channelTitle = extracted.channelTitle;
      }
    }
  } catch {
    // Keep placeholder if transient error
  }

  if (!isValidChannelId(channelId)) {
    throw new Error('channel-not-found');
  }

  return {
    videoId,
    channelId,
    channelTitle,
    title,
    publishedAt: Date.now(),
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    watchUrl,
  };
}
