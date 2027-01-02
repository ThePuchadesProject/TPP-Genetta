import crypto from 'crypto';
import fs from 'fs';
import {
  dialog,
  ipcMain,
  session,
  type BrowserWindow,
  type IpcMainInvokeEvent,
  type Session,
} from 'electron';
import {
  cleanGroupLabel,
  normalizeGroupKey,
  resolveCanonicalGroup,
} from '../../shared/channelGroups.js';
import type {
  YtChannelsStatePayload,
  YtFeedVideo,
  YtGroup,
} from '../../shared/types.js';
import {
  MAX_IMPORT_BYTES,
  MAX_YT_CACHED_VIDEOS,
  MAX_YT_CHANNELS,
  MAX_YT_GROUPS,
  MAX_YT_HISTORY,
  MAX_YT_SEARCH_HISTORY,
  MAX_YT_WATCH_LATER,
  fetchChannelAvatar,
  fetchChannelFeed,
  isValidChannelId,
  isValidVideoId,
  parseSubscriptionsImport,
  refreshAllChannelFeeds,
  resolveYouTubeChannelInput,
  resolveYouTubeVideoMeta,
} from '../channels.js';
import type { QrCompanionLabels, QrCompanionServer } from '../qrCompanion.js';

export type ChannelsIpcContext = {
  assertTrustedIpcSender: (event: IpcMainInvokeEvent) => void;
  getMainWindow: () => BrowserWindow | null;
  isIncognito: () => boolean;
  getActiveProfileId: () => string | null;
  getActiveContentSession: () => Session | null;
  getActiveChannelsState: () => YtChannelsStatePayload;
  saveActiveChannelsState: (state: YtChannelsStatePayload) => void;
  emitChannelsState: (state: YtChannelsStatePayload) => void;
  emitWebState: () => void;
  emitAppState: () => void;
  updateWebViewBounds: () => void;
  dismissYtTip: () => void;
  getActiveYtChannel: () => { channelId: string; title: string } | null;
  getActiveYtVideo: () => {
    videoId: string;
    channelId: string;
    channelTitle: string;
    title: string;
  } | null;
  sanitizeIncomingFeedVideo: (raw: unknown) => YtFeedVideo | null;
  openYouTubeWatchUrl: (profileId: string, watchUrl: string) => void;
  qrCompanion: QrCompanionServer;
};

export function registerChannelsIpc(ctx: ChannelsIpcContext): void {
  const { assertTrustedIpcSender } = ctx;

  ipcMain.handle('channels:get-state', (event) => {
    assertTrustedIpcSender(event);
    return ctx.getActiveChannelsState();
  });

  ipcMain.handle(
    'channels:add',
    async (event, input: unknown, group: unknown, rawGroupIds?: unknown) => {
      assertTrustedIpcSender(event);
      if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
        return { ok: false, error: 'incognito' };
      }
      const rawInput = typeof input === 'string' ? input.trim() : '';
      if (!rawInput) return { ok: false, error: 'invalid-channel-url' };
      const state = ctx.getActiveChannelsState();
      if (state.channels.length >= MAX_YT_CHANNELS) {
        return { ok: false, error: 'limit-reached', state };
      }
      const contentSession = ctx.getActiveContentSession() ?? session.defaultSession;
      try {
        const resolved = await resolveYouTubeChannelInput(
          (u, init) => contentSession.fetch(u, init),
          rawInput,
          state.hideShorts,
        );
        if (state.channels.some((c) => c.channelId === resolved.channelId)) {
          return { ok: true, alreadyFollowed: true, state };
        }

        let nextGroups = [...state.groups];
        let assignedGroupIds: string[] = [];
        const validGroupIds = new Set(nextGroups.map((g) => g.id));

        if (Array.isArray(rawGroupIds)) {
          for (const gid of rawGroupIds) {
            if (typeof gid === 'string' && validGroupIds.has(gid) && !assignedGroupIds.includes(gid)) {
              assignedGroupIds.push(gid);
            }
          }
        }

        const cleanGroup =
          typeof group === 'string'
            ? resolveCanonicalGroup(
                group,
                nextGroups.map((g) => g.name),
              )
            : '';
        if (assignedGroupIds.length === 0 && cleanGroup) {
          const targetKey = normalizeGroupKey(cleanGroup);
          let match = nextGroups.find((g) => normalizeGroupKey(g.name) === targetKey);
          if (!match && nextGroups.length < MAX_YT_GROUPS) {
            match = { id: crypto.randomUUID(), name: cleanGroup };
            nextGroups.push(match);
          }
          if (match) assignedGroupIds = [match.id];
        }

        const primaryGroupName =
          assignedGroupIds.length > 0
            ? nextGroups.find((g) => g.id === assignedGroupIds[0])?.name ?? ''
            : '';

        const nextChannels = [
          ...state.channels,
          {
            channelId: resolved.channelId,
            title: resolved.channelTitle || resolved.channelId,
            group: primaryGroupName,
            groupIds: assignedGroupIds,
            ...(resolved.avatarUrl ? { avatarUrl: resolved.avatarUrl } : {}),
            addedAt: Date.now(),
            watchCount: 0,
          },
        ];
        const seenVid = new Set(state.videos.map((v) => v.videoId));
        const mergedVideos = [...state.videos];
        for (const v of resolved.videos) {
          if (seenVid.has(v.videoId)) continue;
          seenVid.add(v.videoId);
          mergedVideos.push({ ...v, channelTitle: resolved.channelTitle || v.channelTitle });
        }
        mergedVideos.sort((a, b) => b.publishedAt - a.publishedAt);
        const nextState: YtChannelsStatePayload = {
          ...state,
          groups: nextGroups,
          channels: nextChannels,
          videos: mergedVideos.slice(0, MAX_YT_CACHED_VIDEOS),
          lastRefreshedAt: Date.now(),
        };
        ctx.saveActiveChannelsState(nextState);
        ctx.emitChannelsState(nextState);
        ctx.emitWebState();
        return { ok: true, state: nextState };
      } catch (err) {
        const code = err instanceof Error ? err.message : 'network-error';
        return { ok: false, error: code, state };
      }
    },
  );

  ipcMain.handle('channels:toggle-active', async (event) => {
    assertTrustedIpcSender(event);
    if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, error: 'incognito' };
    }
    const ch = ctx.getActiveYtChannel();
    if (!ch || !isValidChannelId(ch.channelId)) {
      return { ok: false, error: 'channel-not-found' };
    }
    const state = ctx.getActiveChannelsState();
    const exists = state.channels.some((c) => c.channelId === ch.channelId);
    if (exists) {
      const nextState: YtChannelsStatePayload = {
        ...state,
        channels: state.channels.filter((c) => c.channelId !== ch.channelId),
        videos: state.videos.filter((v) => v.channelId !== ch.channelId),
      };
      ctx.saveActiveChannelsState(nextState);
      ctx.emitWebState();
      return { ok: true, followed: false, state: nextState };
    }
    if (state.channels.length >= MAX_YT_CHANNELS) {
      return { ok: false, error: 'limit-reached', state };
    }
    let resolvedTitle = ch.title || ch.channelId;
    let avatarUrl: string | undefined;
    let initialVideos: YtFeedVideo[] = [];
    try {
      const contentSession = ctx.getActiveContentSession() ?? session.defaultSession;
      const [feed, fetchedAvatar] = await Promise.all([
        fetchChannelFeed(
          (u, init) => contentSession.fetch(u, init),
          ch.channelId,
          state.hideShorts,
        ),
        fetchChannelAvatar(
          (u, init) => contentSession.fetch(u, init),
          ch.channelId,
        ),
      ]);
      if (feed.channelTitle) resolvedTitle = feed.channelTitle;
      avatarUrl = fetchedAvatar;
      initialVideos = feed.videos;
    } catch {
      // Allow following even if immediate feed fetch fails transiently
    }
    const seenVid = new Set(state.videos.map((v) => v.videoId));
    const mergedVideos = [...state.videos];
    for (const v of initialVideos) {
      if (seenVid.has(v.videoId)) continue;
      seenVid.add(v.videoId);
      mergedVideos.push({ ...v, channelTitle: resolvedTitle || v.channelTitle });
    }
    mergedVideos.sort((a, b) => b.publishedAt - a.publishedAt);
    const nextState: YtChannelsStatePayload = {
      ...state,
      channels: [
        ...state.channels,
        {
          channelId: ch.channelId,
          title: resolvedTitle,
          group: '',
          groupIds: [],
          ...(avatarUrl ? { avatarUrl } : {}),
          addedAt: Date.now(),
          watchCount: 0,
        },
      ],
      videos: mergedVideos.slice(0, MAX_YT_CACHED_VIDEOS),
      lastRefreshedAt: initialVideos.length > 0 ? Date.now() : state.lastRefreshedAt,
    };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitWebState();
    return { ok: true, followed: true, state: nextState };
  });

  ipcMain.handle('channels:remove', (event, channelId: unknown) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    if (typeof channelId !== 'string' || !isValidChannelId(channelId)) {
      return { ok: false, state };
    }
    const nextState: YtChannelsStatePayload = {
      ...state,
      channels: state.channels.filter((c) => c.channelId !== channelId),
      videos: state.videos.filter((v) => v.channelId !== channelId),
    };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitWebState();
    return { ok: true, state: nextState };
  });

  ipcMain.handle('channels:update-group', (event, channelId: unknown, group: unknown) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    if (typeof channelId !== 'string' || !isValidChannelId(channelId)) {
      return { ok: false, state };
    }
    const nextGroups = [...state.groups];
    const cleanGroup =
      typeof group === 'string'
        ? resolveCanonicalGroup(
            group,
            nextGroups.map((g) => g.name),
          )
        : '';
    let groupIds: string[] = [];
    if (cleanGroup) {
      const key = normalizeGroupKey(cleanGroup);
      let existing = nextGroups.find((g) => normalizeGroupKey(g.name) === key);
      if (!existing && nextGroups.length < MAX_YT_GROUPS) {
        existing = { id: crypto.randomUUID(), name: cleanGroup };
        nextGroups.push(existing);
      }
      if (existing) groupIds = [existing.id];
    }
    const primaryName =
      groupIds.length > 0
        ? nextGroups.find((g) => g.id === groupIds[0])?.name ?? ''
        : '';
    const nextState: YtChannelsStatePayload = {
      ...state,
      groups: nextGroups,
      channels: state.channels.map((c) =>
        c.channelId === channelId ? { ...c, group: primaryName, groupIds } : c,
      ),
    };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle('channels:create-group', (event, rawName: unknown) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, error: 'incognito', state };
    }
    const cleaned = typeof rawName === 'string' ? cleanGroupLabel(rawName) : '';
    if (!cleaned) {
      return { ok: false, error: 'invalid-name', state };
    }
    const key = normalizeGroupKey(cleaned);
    const existing = state.groups.find((g) => normalizeGroupKey(g.name) === key);
    if (existing) {
      return { ok: true, group: existing, alreadyExists: true, state };
    }
    if (state.groups.length >= MAX_YT_GROUPS) {
      return { ok: false, error: 'limit-reached', state };
    }
    const group: YtGroup = { id: crypto.randomUUID(), name: cleaned };
    const nextState: YtChannelsStatePayload = {
      ...state,
      groups: [...state.groups, group],
    };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitChannelsState(nextState);
    return { ok: true, group, state: nextState };
  });

  ipcMain.handle('channels:rename-group', (event, groupId: unknown, rawName: unknown) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    if (typeof groupId !== 'string' || ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, state };
    }
    const cleaned = typeof rawName === 'string' ? cleanGroupLabel(rawName) : '';
    if (!cleaned) return { ok: false, error: 'invalid-name', state };
    const key = normalizeGroupKey(cleaned);
    const duplicate = state.groups.some(
      (g) => g.id !== groupId && normalizeGroupKey(g.name) === key,
    );
    if (duplicate) return { ok: false, error: 'duplicate-name', state };

    const groups = state.groups.map((g) =>
      g.id === groupId ? { ...g, name: cleaned } : g,
    );
    const channels = state.channels.map((ch) => {
      if (ch.groupIds[0] === groupId) {
        return { ...ch, group: cleaned };
      }
      return ch;
    });
    const nextState: YtChannelsStatePayload = { ...state, groups, channels };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle('channels:delete-group', (event, groupId: unknown) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    if (typeof groupId !== 'string' || ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, state };
    }
    const groups = state.groups.filter((g) => g.id !== groupId);
    const groupNameById = new Map(groups.map((g) => [g.id, g.name]));
    const channels = state.channels.map((ch) => {
      const nextIds = ch.groupIds.filter((id) => id !== groupId);
      const primaryName = nextIds.length > 0 ? groupNameById.get(nextIds[0]) ?? '' : '';
      return { ...ch, groupIds: nextIds, group: primaryName };
    });
    const nextState: YtChannelsStatePayload = { ...state, groups, channels };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle(
    'channels:set-group-members',
    (event, groupId: unknown, rawChannelIds: unknown) => {
      assertTrustedIpcSender(event);
      const state = ctx.getActiveChannelsState();
      if (
        typeof groupId !== 'string' ||
        !Array.isArray(rawChannelIds) ||
        ctx.isIncognito() ||
        !ctx.getActiveProfileId()
      ) {
        return { ok: false, state };
      }
      const targetGroup = state.groups.find((g) => g.id === groupId);
      if (!targetGroup) return { ok: false, state };
      const memberSet = new Set(
        rawChannelIds.filter((id): id is string => typeof id === 'string' && isValidChannelId(id)),
      );
      const groupNameById = new Map(state.groups.map((g) => [g.id, g.name]));
      const channels = state.channels.map((ch) => {
        const shouldHave = memberSet.has(ch.channelId);
        const alreadyHas = ch.groupIds.includes(groupId);
        let nextIds = ch.groupIds;
        if (shouldHave && !alreadyHas) {
          nextIds = [...ch.groupIds, groupId];
        } else if (!shouldHave && alreadyHas) {
          nextIds = ch.groupIds.filter((id) => id !== groupId);
        } else {
          return ch;
        }
        const primaryName = nextIds.length > 0 ? groupNameById.get(nextIds[0]) ?? '' : '';
        return { ...ch, groupIds: nextIds, group: primaryName };
      });
      const nextState: YtChannelsStatePayload = { ...state, channels };
      ctx.saveActiveChannelsState(nextState);
      ctx.emitChannelsState(nextState);
      return { ok: true, state: nextState };
    },
  );

  ipcMain.handle('channels:record-search', (event, rawQuery: unknown) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    if (ctx.isIncognito() || !ctx.getActiveProfileId() || typeof rawQuery !== 'string') {
      return { ok: false, state };
    }
    const cleaned = rawQuery.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!cleaned) return { ok: false, state };
    const lower = cleaned.toLowerCase();
    const searchHistory = [
      cleaned,
      ...state.searchHistory.filter((q) => q.toLowerCase() !== lower),
    ].slice(0, MAX_YT_SEARCH_HISTORY);
    const nextState: YtChannelsStatePayload = { ...state, searchHistory };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle('channels:remove-search-item', (event, rawQuery: unknown) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    if (ctx.isIncognito() || !ctx.getActiveProfileId() || typeof rawQuery !== 'string') {
      return { ok: false, state };
    }
    const lower = rawQuery.trim().toLowerCase();
    const searchHistory = state.searchHistory.filter((q) => q.toLowerCase() !== lower);
    const nextState: YtChannelsStatePayload = { ...state, searchHistory };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle('channels:clear-search-history', (event) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, state };
    }
    const nextState: YtChannelsStatePayload = { ...state, searchHistory: [] };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle('channels:set-hide-shorts', (event, hideShorts: unknown) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    const nextState: YtChannelsStatePayload = {
      ...state,
      hideShorts: Boolean(hideShorts),
    };
    ctx.saveActiveChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle('channels:import-file', async (event) => {
    assertTrustedIpcSender(event);
    if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, error: 'incognito' };
    }
    const opts: Electron.OpenDialogOptions = {
      properties: ['openFile'],
      filters: [
        { name: 'YouTube Subscriptions (CSV / OPML)', extensions: ['csv', 'opml', 'xml'] },
      ],
    };
    const mainWindow = ctx.getMainWindow();
    const res = mainWindow
      ? await dialog.showOpenDialog(mainWindow, opts)
      : await dialog.showOpenDialog(opts);
    if (res.canceled || res.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    try {
      const filePath = res.filePaths[0];
      const stat = fs.statSync(filePath);
      if (stat.size > MAX_IMPORT_BYTES) {
        return { ok: false, error: 'import-too-large' };
      }
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = parseSubscriptionsImport(raw);
      if (parsed.length === 0) {
        return { ok: false, error: 'no-channels-found' };
      }
      const state = ctx.getActiveChannelsState();
      const existing = new Set(state.channels.map((c) => c.channelId));
      const added: typeof state.channels = [];
      for (const item of parsed) {
        if (existing.has(item.channelId)) continue;
        if (state.channels.length + added.length >= MAX_YT_CHANNELS) break;
        existing.add(item.channelId);
        added.push({
          channelId: item.channelId,
          title: item.title,
          group: '',
          groupIds: [],
          addedAt: Date.now(),
          watchCount: 0,
        });
      }
      let nextState: YtChannelsStatePayload = {
        ...state,
        channels: [...state.channels, ...added],
      };
      if (added.length > 0) {
        const contentSession = ctx.getActiveContentSession() ?? session.defaultSession;
        nextState = await refreshAllChannelFeeds(
          (u, init) => contentSession.fetch(u, init),
          nextState,
        );
      }
      ctx.saveActiveChannelsState(nextState);
      ctx.emitWebState();
      return { ok: true, importedCount: added.length, state: nextState };
    } catch (err) {
      const code = err instanceof Error ? err.message : 'import-error';
      return { ok: false, error: code };
    }
  });

  ipcMain.handle('channels:refresh', async (event) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    if (ctx.isIncognito() || !ctx.getActiveProfileId() || state.channels.length === 0) {
      return { ok: true, state };
    }
    const contentSession = ctx.getActiveContentSession() ?? session.defaultSession;
    const nextState = await refreshAllChannelFeeds(
      (u, init) => contentSession.fetch(u, init),
      state,
    );
    ctx.saveActiveChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle('channels:toggle-watch-later', (event, rawVideo: unknown) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    const video = ctx.sanitizeIncomingFeedVideo(rawVideo);
    if (!video || ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, state };
    }
    const exists = state.watchLater.some((v) => v.videoId === video.videoId);
    const watchLater = exists
      ? state.watchLater.filter((v) => v.videoId !== video.videoId)
      : [video, ...state.watchLater].slice(0, MAX_YT_WATCH_LATER);
    const nextState: YtChannelsStatePayload = { ...state, watchLater };
    ctx.saveActiveChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle('channels:record-watch', (event, rawVideo: unknown) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    const video = ctx.sanitizeIncomingFeedVideo(rawVideo);
    if (!video || ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, state };
    }
    const now = Date.now();
    const alreadyWatched = state.history.some((h) => h.videoId === video.videoId);
    const history = [
      {
        videoId: video.videoId,
        channelId: video.channelId,
        channelTitle: video.channelTitle,
        title: video.title,
        thumbnailUrl: video.thumbnailUrl,
        watchUrl: video.watchUrl,
        watchedAt: now,
      },
      ...state.history.filter((h) => h.videoId !== video.videoId),
    ].slice(0, MAX_YT_HISTORY);
    const channels = state.channels.map((c) => {
      if (c.channelId !== video.channelId) return c;
      const uniqueWatched = history.filter((h) => h.channelId === c.channelId).length;
      return {
        ...c,
        watchCount: alreadyWatched ? Math.max(c.watchCount, uniqueWatched) : uniqueWatched,
        lastWatchedAt: now,
      };
    });
    const nextState: YtChannelsStatePayload = { ...state, channels, history };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle('channels:clear-history', (event) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, state };
    }
    const nextState: YtChannelsStatePayload = {
      ...state,
      history: [],
      channels: state.channels.map((c) => ({ ...c, watchCount: 0 })),
    };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle('channels:remove-history-item', (event, videoId: unknown) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, state };
    }
    if (typeof videoId !== 'string' || !isValidVideoId(videoId)) {
      return { ok: false, state };
    }
    const removedEntry = state.history.find((entry) => entry.videoId === videoId);
    if (!removedEntry) {
      return { ok: true, state };
    }
    const history = state.history.filter((entry) => entry.videoId !== videoId);
    const channels = state.channels.map((ch) => {
      if (ch.channelId !== removedEntry.channelId) return ch;
      const uniqueWatched = history.filter((h) => h.channelId === ch.channelId).length;
      return { ...ch, watchCount: uniqueWatched };
    });
    const nextState: YtChannelsStatePayload = { ...state, channels, history };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitChannelsState(nextState);
    return { ok: true, state: nextState };
  });

  ipcMain.handle('web:dismiss-yt-tip', (event) => {
    assertTrustedIpcSender(event);
    ctx.dismissYtTip();
    ctx.updateWebViewBounds();
    ctx.emitAppState();
    ctx.emitWebState();
  });

  ipcMain.handle('channels:toggle-active-video-watch-later', (event) => {
    assertTrustedIpcSender(event);
    const state = ctx.getActiveChannelsState();
    const vid = ctx.getActiveYtVideo();
    if (!vid || ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, state };
    }
    const exists = state.watchLater.some((v) => v.videoId === vid.videoId);
    const video: YtFeedVideo = {
      videoId: vid.videoId,
      channelId: vid.channelId,
      channelTitle: vid.channelTitle,
      title: vid.title,
      publishedAt: Date.now(),
      thumbnailUrl: `https://i.ytimg.com/vi/${vid.videoId}/hqdefault.jpg`,
      watchUrl: `https://www.youtube.com/watch?v=${vid.videoId}`,
    };
    const watchLater = exists
      ? state.watchLater.filter((v) => v.videoId !== vid.videoId)
      : [video, ...state.watchLater].slice(0, MAX_YT_WATCH_LATER);
    const nextState: YtChannelsStatePayload = { ...state, watchLater };
    ctx.saveActiveChannelsState(nextState);
    ctx.emitChannelsState(nextState);
    ctx.emitWebState();
    return { ok: true, saved: !exists, state: nextState };
  });

  ipcMain.handle('channels:add-video-watch-later', async (event, rawUrl: unknown) => {
    assertTrustedIpcSender(event);
    if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, error: 'incognito' };
    }
    const input = typeof rawUrl === 'string' ? rawUrl.trim() : '';
    if (!input) return { ok: false, error: 'invalid-video-url' };
    const contentSession = ctx.getActiveContentSession() ?? session.defaultSession;
    try {
      const video = await resolveYouTubeVideoMeta(
        (u, init) => contentSession.fetch(u, init),
        input,
      );
      const state = ctx.getActiveChannelsState();
      const watchLater = [
        video,
        ...state.watchLater.filter((v) => v.videoId !== video.videoId),
      ].slice(0, MAX_YT_WATCH_LATER);
      const nextState: YtChannelsStatePayload = { ...state, watchLater };
      ctx.saveActiveChannelsState(nextState);
      ctx.emitChannelsState(nextState);
      ctx.emitWebState();
      return { ok: true, video, state: nextState };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'network-error',
      };
    }
  });

  ipcMain.handle('channels:start-qr', async (event, rawLabels: unknown) => {
    assertTrustedIpcSender(event);
    if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
      return { ok: false, error: 'incognito' };
    }
    const labels = rawLabels as QrCompanionLabels;
    const contentSession = ctx.getActiveContentSession() ?? session.defaultSession;
    try {
      const info = await ctx.qrCompanion.start(labels, {
        onAddChannel: async (url, group) => {
          if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
            return { ok: false, error: 'incognito' };
          }
          const state = ctx.getActiveChannelsState();
          if (state.channels.length >= MAX_YT_CHANNELS) {
            return { ok: false, error: 'limit-reached' };
          }
          const resolved = await resolveYouTubeChannelInput(
            (u, init) => contentSession.fetch(u, init),
            url,
            state.hideShorts,
          );
          if (state.channels.some((c) => c.channelId === resolved.channelId)) {
            return {
              ok: true,
              alreadyFollowed: true,
              title: resolved.channelTitle,
            };
          }
          const nextGroups = [...state.groups];
          const cleanGroup = resolveCanonicalGroup(
            group,
            nextGroups.map((g) => g.name),
          );
          let assignedGroupIds: string[] = [];
          if (cleanGroup) {
            const key = normalizeGroupKey(cleanGroup);
            let existing = nextGroups.find((g) => normalizeGroupKey(g.name) === key);
            if (!existing && nextGroups.length < MAX_YT_GROUPS) {
              existing = { id: crypto.randomUUID(), name: cleanGroup };
              nextGroups.push(existing);
            }
            if (existing) assignedGroupIds = [existing.id];
          }
          const nextChannels = [
            ...state.channels,
            {
              channelId: resolved.channelId,
              title: resolved.channelTitle || resolved.channelId,
              group: assignedGroupIds.length > 0 ? cleanGroup : '',
              groupIds: assignedGroupIds,
              ...(resolved.avatarUrl ? { avatarUrl: resolved.avatarUrl } : {}),
              addedAt: Date.now(),
              watchCount: 0,
            },
          ];
          const seenVid = new Set(state.videos.map((v) => v.videoId));
          const mergedVideos = [...state.videos];
          for (const v of resolved.videos) {
            if (seenVid.has(v.videoId)) continue;
            seenVid.add(v.videoId);
            mergedVideos.push({ ...v, channelTitle: resolved.channelTitle || v.channelTitle });
          }
          mergedVideos.sort((a, b) => b.publishedAt - a.publishedAt);
          const nextState: YtChannelsStatePayload = {
            ...state,
            groups: nextGroups,
            channels: nextChannels,
            videos: mergedVideos.slice(0, MAX_YT_CACHED_VIDEOS),
            lastRefreshedAt: Date.now(),
          };
          ctx.saveActiveChannelsState(nextState);
          ctx.emitChannelsState(nextState);
          ctx.emitWebState();
          return { ok: true, title: resolved.channelTitle };
        },
        onWatchLater: async (url) => {
          if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
            return { ok: false, error: 'incognito' };
          }
          const video = await resolveYouTubeVideoMeta(
            (u, init) => contentSession.fetch(u, init),
            url,
          );
          const state = ctx.getActiveChannelsState();
          const watchLater = [
            video,
            ...state.watchLater.filter((v) => v.videoId !== video.videoId),
          ].slice(0, MAX_YT_WATCH_LATER);
          const nextState: YtChannelsStatePayload = { ...state, watchLater };
          ctx.saveActiveChannelsState(nextState);
          ctx.emitChannelsState(nextState);
          ctx.emitWebState();
          return { ok: true, title: video.title };
        },
        onPlayNow: async (url) => {
          const profileId = ctx.getActiveProfileId();
          if (ctx.isIncognito() || !profileId) {
            return { ok: false, error: 'incognito' };
          }
          const video = await resolveYouTubeVideoMeta(
            (u, init) => contentSession.fetch(u, init),
            url,
          );
          const state = ctx.getActiveChannelsState();
          const now = Date.now();
          const alreadyWatched = state.history.some((h) => h.videoId === video.videoId);
          const history = [
            {
              videoId: video.videoId,
              channelId: video.channelId,
              channelTitle: video.channelTitle,
              title: video.title,
              thumbnailUrl: video.thumbnailUrl,
              watchUrl: video.watchUrl,
              watchedAt: now,
            },
            ...state.history.filter((h) => h.videoId !== video.videoId),
          ].slice(0, MAX_YT_HISTORY);
          const channels = state.channels.map((c) =>
            c.channelId === video.channelId
              ? {
                  ...c,
                  watchCount: alreadyWatched
                    ? c.watchCount
                    : history.filter((h) => h.channelId === c.channelId).length,
                  lastWatchedAt: now,
                }
              : c,
          );
          const nextState: YtChannelsStatePayload = { ...state, channels, history };
          ctx.saveActiveChannelsState(nextState);
          ctx.emitChannelsState(nextState);
          ctx.openYouTubeWatchUrl(profileId, video.watchUrl);
          return { ok: true, title: video.title };
        },
        onImportCsv: async (rawText) => {
          if (ctx.isIncognito() || !ctx.getActiveProfileId()) {
            return { ok: false, error: 'incognito' };
          }
          const parsed = parseSubscriptionsImport(rawText);
          if (parsed.length === 0) {
            return { ok: false, error: 'no-channels-found' };
          }
          const state = ctx.getActiveChannelsState();
          const existing = new Set(state.channels.map((c) => c.channelId));
          const added: typeof state.channels = [];
          for (const item of parsed) {
            if (existing.has(item.channelId)) continue;
            if (state.channels.length + added.length >= MAX_YT_CHANNELS) break;
            existing.add(item.channelId);
            added.push({
              channelId: item.channelId,
              title: item.title,
              group: '',
              groupIds: [],
              addedAt: Date.now(),
              watchCount: 0,
            });
          }
          let nextState: YtChannelsStatePayload = {
            ...state,
            channels: [...state.channels, ...added],
          };
          if (added.length > 0) {
            nextState = await refreshAllChannelFeeds(
              (u, init) => contentSession.fetch(u, init),
              nextState,
            );
          }
          ctx.saveActiveChannelsState(nextState);
          ctx.emitChannelsState(nextState);
          ctx.emitWebState();
          return { ok: true, importedCount: added.length };
        },
      });
      return { ok: true, info };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'qr-error',
      };
    }
  });

  ipcMain.handle('channels:stop-qr', (event) => {
    assertTrustedIpcSender(event);
    ctx.qrCompanion.stop();
  });
}
