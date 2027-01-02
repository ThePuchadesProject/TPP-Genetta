import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { dialog, ipcMain, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import {
  DEFAULT_IMAGE_FILTER,
  type ImageFilterProfile,
  type M3uFetchResponse,
  type M3uPlaylist,
  type M3uStatePayload,
} from '../../shared/types.js';
import {
  MAX_M3U_BYTES,
  MAX_PLAYLISTS_PER_PROFILE,
  parseM3uContent,
} from '../m3u.js';
import { validateServiceUrl } from '../security.js';

export type SessionFetchResult = {
  ok: boolean;
  status: number;
  url: string;
  bytes?: Uint8Array;
  error?: string;
};

export type M3uIpcContext = {
  assertTrustedIpcSender: (event: IpcMainInvokeEvent) => void;
  getMainWindow: () => BrowserWindow | null;
  isIncognito: () => boolean;
  getActiveProfileId: () => string | null;
  isActiveProfileKids: () => boolean;
  getActiveM3uState: () => M3uStatePayload;
  saveActiveM3uState: (state: M3uStatePayload) => void;
  fetchViaActiveSession: (
    url: string,
    maxBytes: number,
    timeoutMs: number,
  ) => Promise<SessionFetchResult>;
  getIncognitoFilter: (key: string) => ImageFilterProfile | undefined;
  setIncognitoFilter: (key: string, filter: ImageFilterProfile) => void;
  getServiceFilter: (profileId: string, key: string) => ImageFilterProfile;
  setServiceFilter: (
    profileId: string,
    key: string,
    patch: Partial<ImageFilterProfile>,
  ) => ImageFilterProfile;
  clampImageFilter: (raw: Partial<ImageFilterProfile>) => ImageFilterProfile;
  setM3uPlaying: (playing: boolean) => void;
  setLiveTvActive: (active: boolean) => void;
  isLiveTvActive: () => boolean;
  isLocalPlayerActive: () => boolean;
  isPipOrReturning: () => boolean;
  isWebVisible: () => boolean;
  setPipMode: (enabled: boolean) => void;
  updatePowerSaveBlocker: () => void;
};

export function registerM3uIpc(ctx: M3uIpcContext): void {
  const { assertTrustedIpcSender } = ctx;

  ipcMain.handle('m3u:get-state', (event) => {
    assertTrustedIpcSender(event);
    return ctx.getActiveM3uState();
  });

  ipcMain.handle('m3u:import-file', async (event) => {
    assertTrustedIpcSender(event);
    if (ctx.isActiveProfileKids()) {
      return { ok: false, error: 'kids-blocked' };
    }
    if (!ctx.isIncognito() && !ctx.getActiveProfileId()) {
      return { ok: false, error: 'no-profile' };
    }
    const opts: Electron.OpenDialogOptions = {
      title: 'Import M3U playlist',
      properties: ['openFile'],
      filters: [{ name: 'M3U Playlists', extensions: ['m3u', 'm3u8'] }],
    };
    const mainWindow = ctx.getMainWindow();
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, opts)
      : await dialog.showOpenDialog(opts);
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    const filePath = result.filePaths[0];
    try {
      const stat = fs.statSync(filePath);
      if (!stat.isFile() || stat.size > MAX_M3U_BYTES) {
        return { ok: false, error: 'too-large' };
      }
      const rawText = fs.readFileSync(filePath, 'utf-8');
      const fallbackName =
        path.basename(filePath, path.extname(filePath)).slice(0, 80) || 'Playlist';
      const channels = parseM3uContent(rawText, fallbackName);
      if (channels.length === 0) {
        return { ok: false, error: 'empty' };
      }
      const state = ctx.getActiveM3uState();
      if (state.playlists.length >= MAX_PLAYLISTS_PER_PROFILE) {
        return { ok: false, error: 'max-playlists' };
      }
      const playlist: M3uPlaylist = {
        id: crypto.randomUUID(),
        name: fallbackName,
        sourceType: 'file',
        updatedAt: Date.now(),
        channels,
      };
      const next: M3uStatePayload = {
        playlists: [...state.playlists, playlist],
        favoriteUrls: state.favoriteUrls,
      };
      ctx.saveActiveM3uState(next);
      return { ok: true, playlist, state: next };
    } catch {
      return { ok: false, error: 'import-failed' };
    }
  });

  ipcMain.handle(
    'm3u:import-url',
    async (event, rawUrl: unknown, customName?: unknown) => {
      assertTrustedIpcSender(event);
      if (ctx.isActiveProfileKids()) {
        return { ok: false, error: 'kids-blocked' };
      }
      if (!ctx.isIncognito() && !ctx.getActiveProfileId()) {
        return { ok: false, error: 'no-profile' };
      }
      if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
        return { ok: false, error: 'invalid-url' };
      }
      const checked = validateServiceUrl(rawUrl);
      if (!checked.ok || !checked.url) {
        return { ok: false, error: 'invalid-url' };
      }
      const fetched = await ctx.fetchViaActiveSession(checked.url, MAX_M3U_BYTES, 15_000);
      if (!fetched.ok || !fetched.bytes) {
        return { ok: false, error: fetched.error || 'fetch-failed' };
      }
      try {
        const rawText = Buffer.from(fetched.bytes).toString('utf-8');
        let fallbackName =
          typeof customName === 'string' ? customName.trim().slice(0, 80) : '';
        if (!fallbackName) {
          try {
            const u = new URL(fetched.url);
            const seg = u.pathname.split('/').filter(Boolean).pop();
            fallbackName =
              (seg ? decodeURIComponent(seg).replace(/\.m3u8?$/i, '') : u.hostname).slice(
                0,
                80,
              ) || u.hostname;
          } catch {
            fallbackName = 'Playlist';
          }
        }
        const channels = parseM3uContent(rawText, fallbackName, fetched.url);
        if (channels.length === 0) {
          return { ok: false, error: 'empty' };
        }
        const state = ctx.getActiveM3uState();
        const existingIdx = state.playlists.findIndex(
          (p) => p.sourceType === 'url' && p.sourceUrl === checked.url,
        );
        if (existingIdx === -1 && state.playlists.length >= MAX_PLAYLISTS_PER_PROFILE) {
          return { ok: false, error: 'max-playlists' };
        }
        const playlist: M3uPlaylist = {
          id: existingIdx !== -1 ? state.playlists[existingIdx].id : crypto.randomUUID(),
          name: fallbackName,
          sourceType: 'url',
          sourceUrl: checked.url,
          updatedAt: Date.now(),
          channels,
        };
        const playlists =
          existingIdx !== -1
            ? state.playlists.map((p, i) => (i === existingIdx ? playlist : p))
            : [...state.playlists, playlist];
        const next: M3uStatePayload = { playlists, favoriteUrls: state.favoriteUrls };
        ctx.saveActiveM3uState(next);
        return { ok: true, playlist, state: next };
      } catch {
        return { ok: false, error: 'import-failed' };
      }
    },
  );

  ipcMain.handle('m3u:refresh-playlist', async (event, playlistId: unknown) => {
    assertTrustedIpcSender(event);
    if (ctx.isActiveProfileKids()) {
      return { ok: false, error: 'kids-blocked' };
    }
    if (typeof playlistId !== 'string') {
      return { ok: false, error: 'invalid' };
    }
    const state = ctx.getActiveM3uState();
    const target = state.playlists.find((p) => p.id === playlistId);
    if (!target || target.sourceType !== 'url' || !target.sourceUrl) {
      return { ok: false, error: 'not-refreshable' };
    }
    const fetched = await ctx.fetchViaActiveSession(target.sourceUrl, MAX_M3U_BYTES, 15_000);
    if (!fetched.ok || !fetched.bytes) {
      return { ok: false, error: fetched.error || 'fetch-failed' };
    }
    try {
      const rawText = Buffer.from(fetched.bytes).toString('utf-8');
      const channels = parseM3uContent(rawText, target.name, fetched.url);
      if (channels.length === 0) {
        return { ok: false, error: 'empty' };
      }
      const next: M3uStatePayload = {
        playlists: state.playlists.map((p) =>
          p.id === playlistId ? { ...p, channels, updatedAt: Date.now() } : p,
        ),
        favoriteUrls: state.favoriteUrls,
      };
      ctx.saveActiveM3uState(next);
      return { ok: true, state: next };
    } catch {
      return { ok: false, error: 'import-failed' };
    }
  });

  ipcMain.handle('m3u:remove-playlist', (event, playlistId: unknown) => {
    assertTrustedIpcSender(event);
    if (ctx.isActiveProfileKids()) {
      return { ok: false, state: { playlists: [], favoriteUrls: [] } };
    }
    if (typeof playlistId !== 'string') {
      return { ok: false, state: ctx.getActiveM3uState() };
    }
    const state = ctx.getActiveM3uState();
    const next: M3uStatePayload = {
      playlists: state.playlists.filter((p) => p.id !== playlistId),
      favoriteUrls: state.favoriteUrls,
    };
    ctx.saveActiveM3uState(next);
    return { ok: true, state: next };
  });

  ipcMain.handle(
    'm3u:update-playlist',
    async (event, playlistId: unknown, newName: unknown, newUrl?: unknown) => {
      assertTrustedIpcSender(event);
      if (ctx.isActiveProfileKids()) {
        return { ok: false, error: 'kids-blocked' };
      }
      if (typeof playlistId !== 'string') {
        return { ok: false, error: 'invalid' };
      }
      const state = ctx.getActiveM3uState();
      const target = state.playlists.find((p) => p.id === playlistId);
      if (!target) {
        return { ok: false, error: 'not-found' };
      }
      const cleanName =
        typeof newName === 'string'
          ? newName
              .replace(/[\u0000-\u001F\u007F]/g, '')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 80)
          : '';
      if (!cleanName) {
        return { ok: false, error: 'invalid-name' };
      }

      const trimmedUrl = typeof newUrl === 'string' ? newUrl.trim() : '';
      if (target.sourceType === 'url' && trimmedUrl && trimmedUrl !== target.sourceUrl) {
        const checked = validateServiceUrl(trimmedUrl);
        if (!checked.ok || !checked.url) {
          return { ok: false, error: 'invalid-url' };
        }
        const fetched = await ctx.fetchViaActiveSession(checked.url, MAX_M3U_BYTES, 15_000);
        if (!fetched.ok || !fetched.bytes) {
          return { ok: false, error: fetched.error || 'fetch-failed' };
        }
        try {
          const rawText = Buffer.from(fetched.bytes).toString('utf-8');
          const channels = parseM3uContent(rawText, cleanName, fetched.url);
          if (channels.length === 0) {
            return { ok: false, error: 'empty' };
          }
          const next: M3uStatePayload = {
            playlists: state.playlists.map((p) =>
              p.id === playlistId
                ? {
                    ...p,
                    name: cleanName,
                    sourceUrl: checked.url,
                    channels,
                    updatedAt: Date.now(),
                  }
                : p,
            ),
            favoriteUrls: state.favoriteUrls,
          };
          ctx.saveActiveM3uState(next);
          return { ok: true, state: next };
        } catch {
          return { ok: false, error: 'import-failed' };
        }
      }

      const next: M3uStatePayload = {
        playlists: state.playlists.map((p) =>
          p.id === playlistId ? { ...p, name: cleanName, updatedAt: Date.now() } : p,
        ),
        favoriteUrls: state.favoriteUrls,
      };
      ctx.saveActiveM3uState(next);
      return { ok: true, state: next };
    },
  );

  ipcMain.handle('m3u:toggle-favorite', (event, channelUrl: unknown) => {
    assertTrustedIpcSender(event);
    if (ctx.isActiveProfileKids()) {
      return { ok: false, state: { playlists: [], favoriteUrls: [] } };
    }
    if (typeof channelUrl !== 'string') {
      return { ok: false, state: ctx.getActiveM3uState() };
    }
    const checked = validateServiceUrl(channelUrl);
    if (!checked.ok || !checked.url) {
      return { ok: false, state: ctx.getActiveM3uState() };
    }
    const state = ctx.getActiveM3uState();
    const exists = state.favoriteUrls.includes(checked.url);
    const favoriteUrls = exists
      ? state.favoriteUrls.filter((u) => u !== checked.url)
      : [...state.favoriteUrls, checked.url];
    const next: M3uStatePayload = { playlists: state.playlists, favoriteUrls };
    ctx.saveActiveM3uState(next);
    return { ok: true, state: next };
  });

  ipcMain.handle(
    'm3u:fetch',
    async (
      event,
      rawUrl: unknown,
      responseType: unknown,
    ): Promise<M3uFetchResponse> => {
      assertTrustedIpcSender(event);
      if (ctx.isActiveProfileKids()) {
        return { ok: false, status: 403, url: '', error: 'kids-blocked' };
      }
      if (typeof rawUrl !== 'string') {
        return { ok: false, status: 0, url: '', error: 'invalid-url' };
      }
      const isBinary = responseType === 'arraybuffer';
      const fetched = await ctx.fetchViaActiveSession(rawUrl, 32 * 1024 * 1024, 15_000);
      if (!fetched.ok || !fetched.bytes) {
        return {
          ok: false,
          status: fetched.status,
          url: fetched.url,
          error: fetched.error || 'fetch-failed',
        };
      }
      if (isBinary) {
        return {
          ok: true,
          status: fetched.status,
          url: fetched.url,
          buffer: fetched.bytes,
        };
      }
      return {
        ok: true,
        status: fetched.status,
        url: fetched.url,
        text: Buffer.from(fetched.bytes).toString('utf-8'),
      };
    },
  );

  ipcMain.handle('m3u:set-playing', (event, playing: unknown) => {
    assertTrustedIpcSender(event);
    ctx.setM3uPlaying(Boolean(playing));
    ctx.updatePowerSaveBlocker();
  });

  ipcMain.handle('m3u:set-active', (event, active: unknown) => {
    assertTrustedIpcSender(event);
    ctx.setLiveTvActive(Boolean(active));
    if (
      !ctx.isLiveTvActive() &&
      !ctx.isLocalPlayerActive() &&
      ctx.isPipOrReturning() &&
      !ctx.isWebVisible()
    ) {
      ctx.setPipMode(false);
    }
  });

  ipcMain.handle('m3u:get-filter', (event) => {
    assertTrustedIpcSender(event);
    if (ctx.isIncognito()) {
      return ctx.getIncognitoFilter('__genetta_m3u__') ?? { ...DEFAULT_IMAGE_FILTER };
    }
    const profileId = ctx.getActiveProfileId();
    if (!profileId) return { ...DEFAULT_IMAGE_FILTER };
    return ctx.getServiceFilter(profileId, '__genetta_m3u__');
  });

  ipcMain.handle(
    'm3u:set-filter',
    (event, patch: unknown): ImageFilterProfile => {
      assertTrustedIpcSender(event);
      const raw = (patch && typeof patch === 'object' ? patch : {}) as Partial<ImageFilterProfile>;
      if (ctx.isIncognito()) {
        const clamped = ctx.clampImageFilter(raw);
        ctx.setIncognitoFilter('__genetta_m3u__', clamped);
        return clamped;
      }
      const profileId = ctx.getActiveProfileId();
      if (!profileId) return ctx.clampImageFilter(raw);
      return ctx.setServiceFilter(profileId, '__genetta_m3u__', raw);
    },
  );
}
