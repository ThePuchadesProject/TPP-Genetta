import type {
  YtChannel,
  YtChannelsStatePayload,
  YtFeedVideo,
} from './types.js';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'over', 'your',
  'about', 'what', 'when', 'where', 'which', 'how', 'why', 'who', 'will',
  'para', 'como', 'este', 'esta', 'esto', 'estos', 'estas', 'todo', 'todos',
  'sobre', 'desde', 'hasta', 'pero', 'porque', 'cuando', 'donde', 'quien',
  'más', 'mas', 'muy', 'bien', 'sin', 'con', 'por', 'una', 'uno', 'unos',
  'unas', 'del', 'las', 'los', 'que', 'official', 'video', 'live', 'full',
  'hd', '4k', 'ep', 'episode', 'part', 'new', '2024', '2025', '2026',
]);

function tokenizeTitle(title: string): string[] {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9\u00c0-\u024f\u0400-\u04ff\u3040-\u9fff]+/i)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
}

export function rankVideosForYou(
  state: YtChannelsStatePayload,
  nowMs = Date.now(),
): YtFeedVideo[] {
  const channelMap = new Map<string, YtChannel>();
  const groupWatchCounts = new Map<string, number>();
  for (const ch of state.channels) {
    channelMap.set(ch.channelId, ch);
    if (ch.group && ch.watchCount > 0) {
      groupWatchCounts.set(
        ch.group,
        (groupWatchCounts.get(ch.group) ?? 0) + ch.watchCount,
      );
    }
  }

  const watchedIds = new Set(state.history.map((h) => h.videoId));
  const keywordWeights = new Map<string, number>();

  for (const h of state.history.slice(0, 60)) {
    for (const token of tokenizeTitle(h.title)) {
      keywordWeights.set(token, (keywordWeights.get(token) ?? 0) + 1.5);
    }
  }
  for (const wl of state.watchLater.slice(0, 40)) {
    for (const token of tokenizeTitle(wl.title)) {
      keywordWeights.set(token, (keywordWeights.get(token) ?? 0) + 1.0);
    }
  }

  const scored = state.videos.map((video) => {
    const ch = channelMap.get(video.channelId);
    const ageHours = Math.max(0, (nowMs - video.publishedAt) / 3_600_000);

    // 1. Freshness curve (0..45 pts)
    const recencyScore = Math.exp(-ageHours / 96) * 45;

    // 2. Channel affinity (0..30 pts + recent boost)
    const watchCount = ch?.watchCount ?? 0;
    const channelScore = Math.min(30, Math.log1p(watchCount) * 12);
    const recentChBoost =
      ch?.lastWatchedAt && nowMs - ch.lastWatchedAt < 7 * 86_400_000 ? 6 : 0;

    // 3. Group affinity (0..12 pts)
    const groupScore =
      ch?.group ? Math.min(12, Math.log1p(groupWatchCounts.get(ch.group) ?? 0) * 5) : 0;

    // 4. Local title keyword affinity (0..18 pts)
    let kwRaw = 0;
    for (const token of tokenizeTitle(video.title)) {
      kwRaw += keywordWeights.get(token) ?? 0;
    }
    const keywordScore = Math.min(18, kwRaw * 2.5);

    // 5. Watched penalty so unseen videos surface first
    const watchedPenalty = watchedIds.has(video.videoId) ? -60 : 0;

    const totalScore =
      recencyScore + channelScore + recentChBoost + groupScore + keywordScore + watchedPenalty;

    return { video, totalScore };
  });

  scored.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return b.video.publishedAt - a.video.publishedAt;
  });

  return scored.map((item) => item.video);
}
