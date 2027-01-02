import path from 'path';
import {
  app,
  dialog,
  ipcMain,
  shell,
  type BrowserWindow,
  type IpcMainInvokeEvent,
} from 'electron';
import {
  DEFAULT_IMAGE_FILTER,
  type ImageFilterProfile,
} from '../../shared/types.js';
import {
  AUDIO_EXTENSIONS,
  SUBTITLE_EXTENSIONS,
  VIDEO_EXTENSIONS,
  extractEmbeddedSubtitle,
  findSidecarSubtitleForToken,
  loadLocalPlaybackPosition,
  loadSubtitleFile,
  probeLocalMediaTracks,
  registerLocalMediaFiles,
  resolveLocalMediaToken,
  saveLocalPlaybackPosition,
  saveSubtitleBesideToken,
  scanFolderForLocalMedia,
} from '../localMedia.js';
import {
  buildWebSubtitleSearchUrl,
  computeOpenSubtitlesHash,
  downloadOpenSubtitle,
  parseMediaFilename,
  searchOpenSubtitles,
} from '../subtitles.js';

export type LocalMediaIpcContext = {
  assertTrustedIpcSender: (event: IpcMainInvokeEvent) => void;
  getMainWindow: () => BrowserWindow | null;
  isIncognito: () => boolean;
  getActiveProfileId: () => string | null;
  getIncognitoFilter: (key: string) => ImageFilterProfile | undefined;
  setIncognitoFilter: (key: string, filter: ImageFilterProfile) => void;
  getServiceFilter: (profileId: string, key: string) => ImageFilterProfile;
  setServiceFilter: (
    profileId: string,
    key: string,
    patch: Partial<ImageFilterProfile>,
  ) => ImageFilterProfile;
  clampImageFilter: (raw: Partial<ImageFilterProfile>) => ImageFilterProfile;
  getOpenSubtitlesApiKey: () => string;
  setLocalPlayerPlaying: (playing: boolean) => void;
  setLocalPlayerActive: (active: boolean) => void;
  isLocalPlayerActive: () => boolean;
  isLiveTvActive: () => boolean;
  isPipOrReturning: () => boolean;
  isWebVisible: () => boolean;
  setPipMode: (enabled: boolean) => void;
  updatePowerSaveBlocker: () => void;
};

export function registerLocalMediaIpc(ctx: LocalMediaIpcContext): void {
  const { assertTrustedIpcSender } = ctx;

  ipcMain.handle('local:pick-files', async (event) => {
    assertTrustedIpcSender(event);
    const mediaExts = Array.from(
      new Set([
        ...Array.from(VIDEO_EXTENSIONS).map((e) => e.slice(1)),
        ...Array.from(AUDIO_EXTENSIONS).map((e) => e.slice(1)),
      ]),
    );
    const opts: Electron.OpenDialogOptions = {
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Media', extensions: mediaExts }],
    };
    const mainWindow = ctx.getMainWindow();
    const res = mainWindow
      ? await dialog.showOpenDialog(mainWindow, opts)
      : await dialog.showOpenDialog(opts);
    if (res.canceled || res.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    return { ok: true, items: registerLocalMediaFiles(res.filePaths) };
  });

  ipcMain.handle('local:pick-folder', async (event) => {
    assertTrustedIpcSender(event);
    const opts: Electron.OpenDialogOptions = {
      properties: ['openDirectory'],
    };
    const mainWindow = ctx.getMainWindow();
    const res = mainWindow
      ? await dialog.showOpenDialog(mainWindow, opts)
      : await dialog.showOpenDialog(opts);
    if (res.canceled || res.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    return { ok: true, items: scanFolderForLocalMedia(res.filePaths[0]) };
  });

  ipcMain.handle('local:pick-subtitle', async (event) => {
    assertTrustedIpcSender(event);
    const opts: Electron.OpenDialogOptions = {
      properties: ['openFile'],
      filters: [
        {
          name: 'Subtitles',
          extensions: Array.from(SUBTITLE_EXTENSIONS).map((e) => e.slice(1)),
        },
      ],
    };
    const mainWindow = ctx.getMainWindow();
    const res = mainWindow
      ? await dialog.showOpenDialog(mainWindow, opts)
      : await dialog.showOpenDialog(opts);
    if (res.canceled || res.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    const loaded = loadSubtitleFile(res.filePaths[0]);
    if (!loaded) {
      return { ok: false, error: 'invalid-subtitle' };
    }
    return { ok: true, name: loaded.name, vttText: loaded.vttText };
  });

  ipcMain.handle('local:set-playing', (event, playing: unknown) => {
    assertTrustedIpcSender(event);
    ctx.setLocalPlayerPlaying(Boolean(playing));
    ctx.updatePowerSaveBlocker();
  });

  ipcMain.handle('local:set-active', (event, active: unknown) => {
    assertTrustedIpcSender(event);
    ctx.setLocalPlayerActive(Boolean(active));
    if (
      !ctx.isLocalPlayerActive() &&
      !ctx.isLiveTvActive() &&
      ctx.isPipOrReturning() &&
      !ctx.isWebVisible()
    ) {
      ctx.setPipMode(false);
    }
  });

  ipcMain.handle('local:get-filter', (event) => {
    assertTrustedIpcSender(event);
    if (ctx.isIncognito()) {
      return ctx.getIncognitoFilter('__genetta_local__') ?? { ...DEFAULT_IMAGE_FILTER };
    }
    const profileId = ctx.getActiveProfileId();
    if (!profileId) return { ...DEFAULT_IMAGE_FILTER };
    return ctx.getServiceFilter(profileId, '__genetta_local__');
  });

  ipcMain.handle(
    'local:set-filter',
    (event, patch: unknown): ImageFilterProfile => {
      assertTrustedIpcSender(event);
      const raw = (patch && typeof patch === 'object' ? patch : {}) as Partial<ImageFilterProfile>;
      if (ctx.isIncognito()) {
        const clamped = ctx.clampImageFilter(raw);
        ctx.setIncognitoFilter('__genetta_local__', clamped);
        return clamped;
      }
      const profileId = ctx.getActiveProfileId();
      if (!profileId) return ctx.clampImageFilter(raw);
      return ctx.setServiceFilter(profileId, '__genetta_local__', raw);
    },
  );

  ipcMain.handle(
    'local:probe-media',
    async (event, token: unknown, preferredLang?: unknown) => {
      assertTrustedIpcSender(event);
      if (typeof token !== 'string' || !token) {
        return {
          ffprobeAvailable: false,
          audioTracks: [],
          subtitleTracks: [],
          parsedQuery: { query: '', isEpisode: false },
          sidecarSubtitle: null,
          resumePositionSec: null,
        };
      }
      const filePath = resolveLocalMediaToken(token);
      const parsedQuery = filePath
        ? parseMediaFilename(path.basename(filePath))
        : { query: '', isEpisode: false };
      const probe = await probeLocalMediaTracks(token);
      const sidecarSubtitle = findSidecarSubtitleForToken(
        token,
        typeof preferredLang === 'string' ? preferredLang : undefined,
      );
      const profileId = ctx.getActiveProfileId();
      const resumePositionSec =
        !ctx.isIncognito() && profileId
          ? loadLocalPlaybackPosition(app.getPath('userData'), profileId, token)
          : null;
      return { ...probe, parsedQuery, sidecarSubtitle, resumePositionSec };
    },
  );

  ipcMain.handle(
    'local:save-progress',
    (event, token: unknown, positionSec: unknown, durationSec: unknown) => {
      assertTrustedIpcSender(event);
      if (ctx.isIncognito()) return;
      const profileId = ctx.getActiveProfileId();
      if (!profileId || typeof token !== 'string' || !token) return;
      if (typeof positionSec !== 'number' || typeof durationSec !== 'number') return;
      saveLocalPlaybackPosition(
        app.getPath('userData'),
        profileId,
        token,
        positionSec,
        durationSec,
      );
    },
  );

  ipcMain.handle(
    'local:extract-subtitle',
    async (event, token: unknown, streamIndex: unknown) => {
      assertTrustedIpcSender(event);
      if (typeof token !== 'string' || typeof streamIndex !== 'number') {
        return { ok: false, error: 'invalid-stream' };
      }
      return extractEmbeddedSubtitle(token, streamIndex);
    },
  );

  ipcMain.handle('local:search-subtitles', async (event, payload: unknown) => {
    assertTrustedIpcSender(event);
    const apiKey = ctx.getOpenSubtitlesApiKey();
    if (!apiKey) {
      return { ok: false, error: 'missing-key' };
    }
    if (!payload || typeof payload !== 'object') {
      return { ok: false, error: 'network-error' };
    }
    const req = payload as { token?: unknown; query?: unknown; language?: unknown };
    const token = typeof req.token === 'string' ? req.token : '';
    const filePath = token ? resolveLocalMediaToken(token) : null;
    const parsed = filePath
      ? parseMediaFilename(path.basename(filePath))
      : { query: '', isEpisode: false };
    const userQuery = typeof req.query === 'string' ? req.query.trim() : '';
    const finalQuery = userQuery || parsed.query;
    const sameParsedTitle =
      !userQuery || userQuery.toLowerCase() === parsed.query.toLowerCase();
    const hashInfo = filePath ? await computeOpenSubtitlesHash(filePath) : null;
    const language = typeof req.language === 'string' ? req.language.trim() : '';

    return searchOpenSubtitles({
      apiKey,
      query: finalQuery,
      year: sameParsedTitle ? parsed.year : undefined,
      season: sameParsedTitle ? parsed.season : undefined,
      episode: sameParsedTitle ? parsed.episode : undefined,
      moviehash: hashInfo?.moviehash,
      language: language || undefined,
      appVersion: app.getVersion(),
    });
  });

  ipcMain.handle('local:download-subtitle', async (event, fileId: unknown) => {
    assertTrustedIpcSender(event);
    const apiKey = ctx.getOpenSubtitlesApiKey();
    if (!apiKey) {
      return { ok: false, error: 'missing-key' };
    }
    if (typeof fileId !== 'number') {
      return { ok: false, error: 'invalid-subtitle' };
    }
    return downloadOpenSubtitle({
      apiKey,
      fileId,
      appVersion: app.getVersion(),
    });
  });

  ipcMain.handle('local:save-subtitle', (event, payload: unknown) => {
    assertTrustedIpcSender(event);
    if (!payload || typeof payload !== 'object') {
      return { ok: false, error: 'not-found' };
    }
    const req = payload as { token?: unknown; rawText?: unknown; language?: unknown };
    if (typeof req.token !== 'string' || typeof req.rawText !== 'string') {
      return { ok: false, error: 'not-found' };
    }
    return saveSubtitleBesideToken(
      req.token,
      req.rawText,
      typeof req.language === 'string' ? req.language : undefined,
    );
  });

  ipcMain.handle(
    'local:open-subtitle-web-search',
    async (event, query: unknown, language?: unknown) => {
      assertTrustedIpcSender(event);
      const url = buildWebSubtitleSearchUrl(
        typeof query === 'string' ? query : '',
        typeof language === 'string' ? language : undefined,
      );
      try {
        await shell.openExternal(url);
        return true;
      } catch {
        return false;
      }
    },
  );
}
