import {
  app,
  BrowserWindow,
  WebContentsView,
  clipboard,
  components,
  dialog,
  ipcMain,
  nativeImage,
  nativeTheme,
  powerSaveBlocker,
  protocol,
  session,
  shell,
  type WebContents,
} from 'electron';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_IMAGE_FILTER,
  type AppSettings,
  type AppStatePayload,
  type CreateProfileInput,
  type ImageFilterProfile,
  type LocaleCode,
  type M3uFetchResponse,
  type M3uPlaylist,
  type M3uStatePayload,
  type MediaControlAction,
  type MultiViewLayout,
  type MultiViewOverlayCorner,
  type MultiViewOverlaySize,
  type MultiViewSlotRect,
  type ProfileAvatarIcon,
  type ProfileVpnInfo,
  type ServiceShortcut,
  type TabMediaProgress,
  type ThemeMode,
  type UpdateProfileInput,
  type WebStatePayload,
  type WebTabInfo,
  type WidevineStatusInfo,
  type YtChannelsStatePayload,
  type YtFeedVideo,
} from '../shared/types.js';
import {
  extractDomain,
  isBlockedPopupUrl,
  isHostAllowedForKids,
  isTrackerUrl,
  validateServiceUrl,
} from './security.js';
import {
  GenettaStore,
  clampImageFilter,
  detectSystemLocale,
  readVideoDecodeModeSync,
} from './store.js';
import { LinuxGamepad, type GamepadWebButton } from './gamepad.js';
import { addToSteam, isAddedToSteam, isGamingMode, isSteamOS } from './steam.js';
import { GenettaUpdater } from './updater.js';
import {
  VpnManager,
  decryptVpnConf,
  encryptVpnConf,
  parseWireGuardConf,
} from './vpn.js';
import {
  controlMedia,
  enqueueFilterUpdate,
  readLiveMediaProgress,
  readPlaybackProgress,
  readVideoStats,
  seekVideoIfNearStart,
} from './media.js';
import {
  cleanupKWinPipHelper,
  ensureKWinPipHelper,
  triggerOwnMprisPlayPause,
} from './kwin.js';
import {
  MAX_PLAYLISTS_PER_PROFILE,
  deleteProfileM3uState,
  loadProfileM3uState,
  saveProfileM3uState,
} from './m3u.js';
import {
  VALID_MULTIVIEW_LAYOUTS,
  computeMultiViewRects,
  getSlotCountForLayout,
  isOverlayMultiViewLayout,
} from './multiview.js';
import {
  clearLocalMediaTokens,
  handleLocalMediaRequest,
} from './localMedia.js';
import {
  MAX_YT_CACHED_VIDEOS,
  MAX_YT_CHANNELS,
  MAX_YT_HISTORY,
  MAX_YT_SEARCH_HISTORY,
  MAX_YT_WATCH_LATER,
  deleteProfileChannelsState,
  emptyChannelsState,
  extractYouTubeVideoId,
  fetchChannelAvatar,
  fetchChannelFeed,
  isValidChannelId,
  isValidVideoId,
  loadProfileChannelsState,
  resolveYouTubeChannelInput,
  saveProfileChannelsState,
} from './channels.js';
import { QrCompanionServer } from './qrCompanion.js';
import { registerChannelsIpc } from './ipc/channelsIpc.js';
import { registerLocalMediaIpc } from './ipc/localMediaIpc.js';
import { registerM3uIpc } from './ipc/m3uIpc.js';
import { registerMediaIpc } from './ipc/mediaIpc.js';
import { registerMultiViewIpc } from './ipc/multiviewIpc.js';
import { registerProfilesIpc } from './ipc/profilesIpc.js';
import { registerSystemIpc } from './ipc/systemIpc.js';
import { registerVpnIpc } from './ipc/vpnIpc.js';
import { registerWebTabsIpc } from './ipc/webTabsIpc.js';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'genetta-media',
    privileges: {
      standard: true,
      secure: true,
      stream: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

const WEB_BAR_HEIGHT = 40;
const GOOGLE_LOGIN_BANNER_HEIGHT = 44;
const PIP_BAR_HEIGHT = 40;
const PIP_DEFAULT_WIDTH = 480;
const PIP_DEFAULT_HEIGHT = 270;
const PIP_MIN_WIDTH = 320;
const PIP_MIN_HEIGHT = 180;
const MEDIA_PANEL_WIDTH = 310;
const MAX_MULTIVIEW_SLOTS = 4;

function getMaxTabs(): number {
  return store ? store.getSettings().maxTabs : 8;
}

type ManagedTab = {
  id: string;
  shortcutId?: string;
  fallbackTitle: string;
  view: WebContentsView;
  warning: 'http' | null;
  hasPlayedMedia: boolean;
  pendingResumePos?: number;
  lastSavedPosSec?: number;
  mediaProgress?: TabMediaProgress | null;
  googleLoginBlocked?: boolean;
  isOnYouTube?: boolean;
  activeYtChannel?: { channelId: string; title: string } | null;
  activeYtVideo?: {
    videoId: string;
    channelId: string;
    channelTitle: string;
    title: string;
  } | null;
  lastRecordedYtVideoId?: string;
  lastRecordedYtSearch?: string;
};

const videoDecodeMode = readVideoDecodeModeSync(app.getPath('userData'));
app.commandLine.appendSwitch('enable-blink-features', 'AudioVideoTracks');
if (videoDecodeMode === 'software') {
  app.commandLine.appendSwitch('disable-accelerated-video-decode');
} else {
  app.commandLine.appendSwitch('ignore-gpu-blocklist');
  // Omit AcceleratedVideoDecodeLinuxZeroCopyGL: causes transient out-of-order/flickering
  // frames and GBM buffer errors on AMD Van Gogh (Steam Deck) with VA-API on Wayland.
  app.commandLine.appendSwitch(
    'enable-features',
    'AcceleratedVideoDecodeLinuxGL,VaapiIgnoreDriverChecks',
  );
}

let store: GenettaStore;
let mainWindow: BrowserWindow | null = null;
const tabs = new Map<string, ManagedTab>();
let tabOrder: string[] = [];
let activeTabId: string | null = null;
let activeProfileId: string | null = null;
let activeProfilePin: string | null = null;
let vpnManager: VpnManager | null = null;
let vpnTransientError: string | undefined;
let incognitoActive = false;
let incognitoPartition: string | null = null;
const incognitoFilters = new Map<string, ImageFilterProfile>();
let incognitoM3uState: M3uStatePayload = { playlists: [], favoriteUrls: [] };
let m3uPlaying = false;
let liveTvActive = false;
let localPlayerPlaying = false;
let localPlayerActive = false;
let webVisible = false;
let webBarVisible = true;
let googleLoginBannerDismissed = false;
const qrCompanion = new QrCompanionServer();
let mediaPanelOpen = false;
let webBarGamepadFocused = false;
let webBarRevealedForGamepad = false;
let lastWebActivitySentAt = 0;
let overlayFocusIdle = false;
let overlayFocusIdleTimer: NodeJS.Timeout | null = null;
let multiViewLayout: MultiViewLayout = 'single';
let multiViewPanelOpen = false;
let multiViewSlotTabIds: string[] = [];
let lastMultiViewRects: MultiViewSlotRect[] = [];
let windowFullscreenTransition = false;
let pipMode = false;
let normalBoundsBeforePip: Electron.Rectangle | null = null;
let wasMaximizedBeforePip = false;
let lastPipBounds: Electron.Rectangle | null = null;
let returnToPipAfterFullscreen = false;
let keyboardCaptureMode = false;
let sleepTimerEndsAt: number | null = null;
let sleepTimerHandle: NodeJS.Timeout | null = null;
let progressTimerHandle: NodeJS.Timeout | null = null;
let homeMediaTimerHandle: NodeJS.Timeout | null = null;
let homeMediaPolling = false;
let powerSaveBlockerId: number | null = null;
let honestUserAgent = '';
let widevineStatus: WidevineStatusInfo = { state: 'unknown' };
let gamepad: LinuxGamepad | null = null;
let updater: GenettaUpdater | null = null;
const tabCursorPos = new Map<string, { x: number; y: number }>();
let lastCursorOverlayAt = 0;
const trackerConfiguredSessions = new WeakSet<Electron.Session>();
let windowBoundsTimer: NodeJS.Timeout | null = null;
let blockedRequestsCount = 0;
let blockedEmitTimer: NodeJS.Timeout | null = null;
let sessionUrlsTimer: NodeJS.Timeout | null = null;

function recordBlockedRequest(): void {
  blockedRequestsCount += 1;
  if (blockedEmitTimer) return;
  blockedEmitTimer = setTimeout(() => {
    blockedEmitTimer = null;
    emitWebState();
    emitAppState();
  }, 1200);
  blockedEmitTimer.unref();
}

function resetBlockedRequestsCount(): void {
  blockedRequestsCount = 0;
  if (blockedEmitTimer) {
    clearTimeout(blockedEmitTimer);
    blockedEmitTimer = null;
  }
}

function snapshotActiveProfileSessionUrls(profileIdOverride?: string | null): void {
  if (incognitoActive) return;
  const pid = profileIdOverride ?? activeProfileId;
  if (!pid) return;
  const urls: string[] = [];
  for (const id of tabOrder) {
    const tab = tabs.get(id);
    const wc = getLiveWebContents(tab);
    if (!wc) continue;
    const raw = wc.getURL();
    if (!raw.startsWith('https://') && !raw.startsWith('http://')) continue;
    urls.push(raw);
    if (urls.length >= getMaxTabs()) break;
  }
  store.setProfileLastSessionUrls(pid, urls);
}

function scheduleSessionUrlsSnapshot(): void {
  if (incognitoActive || !activeProfileId) return;
  if (sessionUrlsTimer) clearTimeout(sessionUrlsTimer);
  sessionUrlsTimer = setTimeout(() => {
    sessionUrlsTimer = null;
    snapshotActiveProfileSessionUrls();
  }, 1500);
  sessionUrlsTimer.unref();
}

function findMatchingShortcutId(profileId: string, rawUrl: string): string | undefined {
  const profile = store.getRawProfile(profileId);
  if (!profile) return undefined;
  const domain = extractDomain(rawUrl);
  if (!domain) return undefined;
  const stripWww = (h: string) => h.replace(/^www\./, '');
  const target = stripWww(domain);
  const found = profile.shortcuts.find((s) => {
    const sd = extractDomain(s.url);
    return sd ? stripWww(sd) === target : false;
  });
  return found?.id;
}

function restoreProfileTabsInBackground(profileId: string): void {
  if (
    incognitoActive ||
    !store.getSettings().restoreTabsOnStartup ||
    tabs.size > 0 ||
    isHeadlessCaptureMode() ||
    process.env.GENETTA_SMOKE === '1'
  ) {
    return;
  }
  const profile = store.getRawProfile(profileId);
  if (!profile) return;
  const savedUrls = store.getProfileLastSessionUrls(profileId);
  if (savedUrls.length === 0) return;

  const createdIds: string[] = [];
  for (const rawUrl of savedUrls) {
    if (createdIds.length >= getMaxTabs()) break;
    const checked = validateServiceUrl(rawUrl);
    if (!checked.ok || !checked.url) continue;
    if (profile.isKids && !isHostAllowedForKids(checked.url, profile.allowedDomains)) {
      continue;
    }
    const shortcutId = findMatchingShortcutId(profileId, checked.url);
    const tab = createTabForProfile(
      profileId,
      checked.url,
      Boolean(checked.isHttps),
      shortcutId,
    );
    tab.view.webContents.loadURL(checked.url).catch(() => {});
    createdIds.push(tab.id);
  }
  if (createdIds.length > 0) {
    activeTabId = createdIds[0];
    webVisible = false;
    updateWebViewBounds();
    emitWebState();
  }
}

function isHeadlessCaptureMode(): boolean {
  return Boolean(
    process.env.GENETTA_CAPTURE_SCREENSHOTS ||
      process.env.GENETTA_RECORD_DEMO ||
      process.env.GENETTA_RECORD_SUITE ||
      process.env.GENETTA_CAPTURE_WELCOME,
  );
}

function scheduleSaveWindowBounds(): void {
  if (isHeadlessCaptureMode() || !mainWindow || mainWindow.isDestroyed()) return;
  if (pipMode || mainWindow.isFullScreen()) return;
  if (windowBoundsTimer) clearTimeout(windowBoundsTimer);
  windowBoundsTimer = setTimeout(() => {
    windowBoundsTimer = null;
    if (!mainWindow || mainWindow.isDestroyed() || pipMode || mainWindow.isFullScreen()) {
      return;
    }
    const maximized = mainWindow.isMaximized();
    const normal = mainWindow.getNormalBounds();
    store.setWindowBounds({
      width: normal.width,
      height: normal.height,
      maximized,
    });
  }, 400);
  windowBoundsTimer.unref();
}

function ensureTrackerFilter(contentSession: Electron.Session): void {
  if (trackerConfiguredSessions.has(contentSession)) return;
  trackerConfiguredSessions.add(contentSession);
  contentSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*'] },
    (details, callback) => {
      if (store?.getSettings().blockTrackers && isTrackerUrl(details.url)) {
        recordBlockedRequest();
        callback({ cancel: true });
        return;
      }
      callback({});
    },
  );
}

function buildHonestUserAgent(defaultUA: string): string {
  return defaultUA
    .replace(/\s*Electron\/[^\s]+/gi, '')
    .replace(/\s*tpp-genetta\/[^\s]+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function localeToAcceptLanguage(locale: LocaleCode): string {
  const map: Record<LocaleCode, string> = {
    es: 'es-ES,es,en',
    'ca-valencia': 'ca-ES-valencia,ca,es-ES,es,en',
    ca: 'ca-ES,ca,es-ES,es,en',
    eu: 'eu-ES,eu,es-ES,es,en',
    gl: 'gl-ES,gl,es-ES,es,en',
    'en-GB': 'en-GB,en',
    'en-US': 'en-US,en',
    fr: 'fr-FR,fr,en',
    de: 'de-DE,de,en',
    it: 'it-IT,it,en',
    pt: 'pt-PT,pt,en',
    'pt-BR': 'pt-BR,pt,en',
    nl: 'nl-NL,nl,en',
    pl: 'pl-PL,pl,en',
    ja: 'ja-JP,ja,en',
    ko: 'ko-KR,ko,en',
    'zh-CN': 'zh-CN,zh,en',
    ar: 'ar,en',
    ru: 'ru-RU,ru,en',
    tr: 'tr-TR,tr,en',
  };
  return map[locale] ?? 'en-GB,en';
}

function getDirSizeBytes(dirPath: string): number {
  let total = 0;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += getDirSizeBytes(full);
    } else if (entry.isFile()) {
      try {
        total += fs.statSync(full).size;
      } catch {
        // Ignore vanished files
      }
    }
  }
  return total;
}

function summarizeWidevine(
  raw: Record<string, { status?: string; version?: string }>,
): WidevineStatusInfo {
  const keys = Object.keys(raw);
  if (keys.length === 0) return { state: 'ready' };
  const first = raw[keys[0]];
  return {
    state: first?.status ?? 'ready',
    version: first?.version,
  };
}

async function initWidevine(): Promise<void> {
  try {
    await components.whenReady();
    widevineStatus = summarizeWidevine(
      components.status() as Record<string, { status?: string; version?: string }>,
    );
  } catch (err) {
    widevineStatus = {
      state: 'error',
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

const THEME_WINDOW_BG: Record<ThemeMode, string> = {
  light: '#F2F0F4',
  oled: '#000000',
  dark: '#10131A',
};

function applyAppTheme(theme: ThemeMode): void {
  nativeTheme.themeSource = theme === 'light' ? 'light' : 'dark';
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor(THEME_WINDOW_BG[theme]);
  }
}

function isYtTipBannerVisible(activeTab: ManagedTab | undefined): boolean {
  if (!activeTab?.isOnYouTube || incognitoActive) return false;
  if (store?.getSettings().ytTipDismissed) return false;
  if (activeTab.googleLoginBlocked && !googleLoginBannerDismissed) return false;
  return true;
}

function getTopOffsetForWindow(isFs: boolean): number {
  if (isFs) return 0;
  if (pipMode) return PIP_BAR_HEIGHT;
  if (!webBarVisible) return 0;
  const activeTab = activeTabId ? tabs.get(activeTabId) : undefined;
  const showGoogleBanner = Boolean(
    activeTab?.googleLoginBlocked && !googleLoginBannerDismissed,
  );
  const showYtTip = !showGoogleBanner && isYtTipBannerVisible(activeTab);
  return WEB_BAR_HEIGHT + (showGoogleBanner || showYtTip ? GOOGLE_LOGIN_BANNER_HEIGHT : 0);
}

const ytResolvedChannelCache = new Map<
  string,
  { channelId: string; title: string; avatarUrl?: string }
>();
const ytResolvingKeys = new Set<string>();
const MAX_YT_RESOLVED_CACHE = 100;

function cacheResolvedYtChannel(
  key: string,
  info: { channelId: string; title: string; avatarUrl?: string },
): void {
  if (!key || !isValidChannelId(info.channelId)) return;
  if (ytResolvedChannelCache.size >= MAX_YT_RESOLVED_CACHE) {
    const oldest = ytResolvedChannelCache.keys().next().value;
    if (oldest) ytResolvedChannelCache.delete(oldest);
  }
  ytResolvedChannelCache.set(key, info);
}

function emitChannelsActionToast(
  kind: 'followed' | 'unfollowed' | 'saved-watch-later' | 'removed-watch-later',
): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('channels:action-toast', { kind });
  }
}

const ytOembedInFlight = new Set<string>();
const ytAvatarInFlight = new Set<string>();

function fetchHistoryChannelAvatarFallback(channelId: string): void {
  if (incognitoActive || !activeProfileId || !isValidChannelId(channelId)) return;
  if (ytAvatarInFlight.has(channelId)) return;
  ytAvatarInFlight.add(channelId);
  const contentSession = getActiveContentSession() ?? session.defaultSession;
  void fetchChannelAvatar((u, init) => contentSession.fetch(u, init), channelId)
    .then((avatarUrl) => {
      if (!avatarUrl) return;
      const cacheKey = `https://www.youtube.com/channel/${channelId}`;
      const cached = ytResolvedChannelCache.get(cacheKey);
      if (cached) {
        cacheResolvedYtChannel(cacheKey, { ...cached, avatarUrl });
      }
      const state = getActiveChannelsState();
      let updated = false;
      const history = state.history.map((h) => {
        if (h.channelId === channelId && !h.channelAvatarUrl) {
          updated = true;
          return { ...h, channelAvatarUrl: avatarUrl };
        }
        return h;
      });
      if (!updated) return;
      const nextState: YtChannelsStatePayload = { ...state, history };
      saveActiveChannelsState(nextState);
      emitChannelsState(nextState);
    })
    .catch(() => {
      // Ignore transient avatar lookup errors
    })
    .finally(() => {
      ytAvatarInFlight.delete(channelId);
    });
}

function cleanYouTubePageTitle(raw: string): string {
  const cleaned = raw
    .replace(/^\(\d+\)\s*/, '')
    .replace(/\s*-\s*YouTube$/i, '')
    .trim();
  if (!cleaned || /^youtube$/i.test(cleaned)) return '';
  return cleaned.slice(0, 200);
}

function isRealVideoTitle(title: string | undefined, videoId: string): boolean {
  if (!title) return false;
  const trimmed = title.trim();
  if (!trimmed || trimmed === videoId || /^youtube$/i.test(trimmed)) return false;
  return true;
}

function syncYouTubePageButtons(tab: ManagedTab): void {
  if (incognitoActive || !activeProfileId || !tab.isOnYouTube) return;
  const wc = getLiveWebContents(tab);
  if (!wc) return;
  const state = getActiveChannelsState();
  const subscribed = Boolean(
    tab.activeYtChannel &&
      state.channels.some((c) => c.channelId === tab.activeYtChannel?.channelId),
  );
  const saved = Boolean(
    tab.activeYtVideo &&
      state.watchLater.some((v) => v.videoId === tab.activeYtVideo?.videoId),
  );
  const payload = JSON.stringify({ subscribed, saved });
  void wc
    .executeJavaScript(
      `window.__genettaSyncYtButtons && window.__genettaSyncYtButtons(${payload})`,
      true,
    )
    .catch(() => {});
}

function fetchYouTubeOembedFallback(tab: ManagedTab, videoId: string): void {
  if (incognitoActive || !activeProfileId || !isValidVideoId(videoId)) return;
  if (ytOembedInFlight.has(videoId)) return;
  ytOembedInFlight.add(videoId);
  const contentSession = getActiveContentSession() ?? session.defaultSession;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${videoId}`,
  )}&format=json`;
  void contentSession
    .fetch(oembedUrl, { signal: AbortSignal.timeout(5000) })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data || typeof data !== 'object') return;
      const rec = data as Record<string, unknown>;
      const rawTitle = typeof rec.title === 'string' ? cleanYouTubePageTitle(rec.title) : '';
      const rawAuthor =
        typeof rec.author_name === 'string' ? rec.author_name.trim().slice(0, 120) : '';
      if (!rawTitle && !rawAuthor) return;
      const currentVid = tab.activeYtVideo;
      if (currentVid && currentVid.videoId === videoId) {
        tab.activeYtVideo = {
          ...currentVid,
          title: isRealVideoTitle(rawTitle, videoId) ? rawTitle : currentVid.title,
          channelTitle:
            rawAuthor && (!currentVid.channelTitle || isValidChannelId(currentVid.channelTitle))
              ? rawAuthor
              : currentVid.channelTitle,
        };
        recordYtWatchAuto(tab);
        if (tab.id === activeTabId) emitWebState();
        return;
      }
      // Even if user navigated away slightly, update existing history entry if present
      const state = getActiveChannelsState();
      const idx = state.history.findIndex((h) => h.videoId === videoId);
      if (idx === -1) return;
      const entry = state.history[idx];
      const nextTitle = isRealVideoTitle(rawTitle, videoId) ? rawTitle : entry.title;
      const nextAuthor =
        rawAuthor && (!entry.channelTitle || isValidChannelId(entry.channelTitle))
          ? rawAuthor
          : entry.channelTitle;
      if (nextTitle === entry.title && nextAuthor === entry.channelTitle) return;
      const history = state.history.map((h, i) =>
        i === idx ? { ...h, title: nextTitle, channelTitle: nextAuthor } : h,
      );
      const nextState: YtChannelsStatePayload = { ...state, history };
      saveActiveChannelsState(nextState);
      emitChannelsState(nextState);
    })
    .catch(() => {
      // Ignore transient oEmbed failures
    })
    .finally(() => {
      ytOembedInFlight.delete(videoId);
    });
}

function emitChannelsState(state: YtChannelsStatePayload): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('channels:state-changed', state);
  }
  const activeTab = activeTabId ? tabs.get(activeTabId) : undefined;
  if (activeTab?.isOnYouTube) {
    syncYouTubePageButtons(activeTab);
  }
}

function getActiveChannelsState(): YtChannelsStatePayload {
  if (incognitoActive || !activeProfileId) return emptyChannelsState();
  return loadProfileChannelsState(app.getPath('userData'), activeProfileId);
}

function saveActiveChannelsState(state: YtChannelsStatePayload): void {
  if (incognitoActive || !activeProfileId) return;
  saveProfileChannelsState(app.getPath('userData'), activeProfileId, state);
}

function sanitizeIncomingFeedVideo(raw: unknown): YtFeedVideo | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  const videoId = typeof v.videoId === 'string' ? v.videoId.trim() : '';
  const channelId = typeof v.channelId === 'string' ? v.channelId.trim() : '';
  if (!isValidVideoId(videoId) || !isValidChannelId(channelId)) return null;
  const title = typeof v.title === 'string' ? v.title.trim().slice(0, 200) : videoId;
  const channelTitle =
    typeof v.channelTitle === 'string' ? v.channelTitle.trim().slice(0, 120) : channelId;
  const publishedAt =
    typeof v.publishedAt === 'number' && Number.isFinite(v.publishedAt)
      ? v.publishedAt
      : Date.now();
  const views =
    typeof v.views === 'number' && Number.isFinite(v.views) && v.views >= 0
      ? Math.floor(v.views)
      : undefined;
  return {
    videoId,
    channelId,
    channelTitle: channelTitle || channelId,
    title: title || videoId,
    publishedAt,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
    ...(views !== undefined ? { views } : {}),
  };
}

function recordYtWatchAuto(tab: ManagedTab): void {
  if (incognitoActive || !activeProfileId || !tab.activeYtVideo) return;
  const vid = tab.activeYtVideo;
  const state = getActiveChannelsState();
  const existing = state.history.find((h) => h.videoId === vid.videoId);
  const knownAvatar =
    state.channels.find((c) => c.channelId === vid.channelId)?.avatarUrl ||
    existing?.channelAvatarUrl ||
    ytResolvedChannelCache.get(`https://www.youtube.com/channel/${vid.channelId}`)?.avatarUrl;

  if (tab.lastRecordedYtVideoId === vid.videoId && existing) {
    const existingHasRealTitle = isRealVideoTitle(existing.title, vid.videoId);
    const incomingHasRealTitle = isRealVideoTitle(vid.title, vid.videoId);
    const existingHasRealAuthor =
      Boolean(existing.channelTitle) && !isValidChannelId(existing.channelTitle);
    const incomingHasRealAuthor =
      Boolean(vid.channelTitle) && !isValidChannelId(vid.channelTitle);
    const shouldUpdateChannel = existing.channelId !== vid.channelId && isValidChannelId(vid.channelId);
    const shouldUpdateTitle =
      incomingHasRealTitle && (!existingHasRealTitle || existing.title !== vid.title);
    const shouldUpdateAuthor =
      incomingHasRealAuthor &&
      (!existingHasRealAuthor || (shouldUpdateChannel && existing.channelTitle !== vid.channelTitle));
    const shouldUpdateAvatar = Boolean(knownAvatar && !existing.channelAvatarUrl);
    if (!shouldUpdateChannel && !shouldUpdateTitle && !shouldUpdateAuthor && !shouldUpdateAvatar) {
      if (!existingHasRealTitle) {
        fetchYouTubeOembedFallback(tab, vid.videoId);
      }
      if (!existing.channelAvatarUrl) {
        fetchHistoryChannelAvatarFallback(vid.channelId);
      }
      return;
    }
    const nextChannelId = shouldUpdateChannel ? vid.channelId : existing.channelId;
    const nextTitle = shouldUpdateTitle ? vid.title : existing.title;
    const nextAuthor = shouldUpdateAuthor ? vid.channelTitle : existing.channelTitle;
    const history = state.history.map((h) =>
      h.videoId === vid.videoId
        ? {
            ...h,
            channelId: nextChannelId,
            title: nextTitle,
            channelTitle: nextAuthor,
            ...(knownAvatar ? { channelAvatarUrl: knownAvatar } : {}),
          }
        : h,
    );
    const nextState: YtChannelsStatePayload = { ...state, history };
    saveActiveChannelsState(nextState);
    emitChannelsState(nextState);
    if (!knownAvatar) {
      fetchHistoryChannelAvatarFallback(nextChannelId);
    }
    return;
  }

  tab.lastRecordedYtVideoId = vid.videoId;
  const now = Date.now();
  const alreadyWatched = Boolean(existing);
  const resolvedTitle = isRealVideoTitle(vid.title, vid.videoId)
    ? vid.title
    : existing && isRealVideoTitle(existing.title, vid.videoId)
      ? existing.title
      : vid.videoId;
  const history = [
    {
      videoId: vid.videoId,
      channelId: vid.channelId,
      channelTitle: vid.channelTitle,
      ...(knownAvatar ? { channelAvatarUrl: knownAvatar } : {}),
      title: resolvedTitle,
      thumbnailUrl: `https://i.ytimg.com/vi/${vid.videoId}/hqdefault.jpg`,
      watchUrl: `https://www.youtube.com/watch?v=${vid.videoId}`,
      watchedAt: now,
    },
    ...state.history.filter((h) => h.videoId !== vid.videoId),
  ].slice(0, MAX_YT_HISTORY);
  const channels = state.channels.map((ch) => {
    if (ch.channelId !== vid.channelId) return ch;
    const uniqueCount = history.filter((h) => h.channelId === ch.channelId).length;
    return {
      ...ch,
      watchCount: alreadyWatched ? Math.max(ch.watchCount, uniqueCount) : uniqueCount,
      lastWatchedAt: now,
    };
  });
  const nextState: YtChannelsStatePayload = { ...state, channels, history };
  saveActiveChannelsState(nextState);
  emitChannelsState(nextState);

  if (!isRealVideoTitle(resolvedTitle, vid.videoId)) {
    fetchYouTubeOembedFallback(tab, vid.videoId);
  }
  if (!knownAvatar) {
    fetchHistoryChannelAvatarFallback(vid.channelId);
  }
}

function recordYtSearchAuto(tab: ManagedTab, rawQuery: string): void {
  if (incognitoActive || !activeProfileId) return;
  const cleaned = rawQuery.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!cleaned) return;
  const lower = cleaned.toLowerCase();
  if (tab.lastRecordedYtSearch === lower) return;
  tab.lastRecordedYtSearch = lower;

  const state = getActiveChannelsState();
  const searchHistory = [
    cleaned,
    ...state.searchHistory.filter((q) => q.toLowerCase() !== lower),
  ].slice(0, MAX_YT_SEARCH_HISTORY);
  const nextState: YtChannelsStatePayload = { ...state, searchHistory };
  saveActiveChannelsState(nextState);
  emitChannelsState(nextState);
}

function resolveTabYouTubeChannelFallback(
  tab: ManagedTab,
  urlOrHandle: string,
  videoTitleHint?: string,
): void {
  if (incognitoActive || !activeProfileId) return;
  const key = urlOrHandle.trim();
  if (!key) return;

  const applyResolved = (info: { channelId: string; title: string; avatarUrl?: string }) => {
    const wc = getLiveWebContents(tab);
    if (!wc) return;
    const currentUrl = wc.getURL();
    const currentVid = extractYouTubeVideoId(currentUrl);
    const prevChId = tab.activeYtChannel?.channelId ?? null;
    const prevChTitle = tab.activeYtChannel?.title ?? null;
    const prevVidId = tab.activeYtVideo?.videoId ?? null;
    tab.activeYtChannel = { channelId: info.channelId, title: info.title };
    if (currentVid) {
      // Never fall back to wc.getTitle() during async watch fallback (may still be previous video)
      const cleanTitle = cleanYouTubePageTitle(videoTitleHint || '');
      tab.activeYtVideo = {
        videoId: currentVid,
        channelId: info.channelId,
        channelTitle: info.title,
        title: cleanTitle || currentVid,
      };
      recordYtWatchAuto(tab);
    }
    syncYouTubePageButtons(tab);
    if (
      tab.id === activeTabId &&
      (prevChId !== info.channelId ||
        prevChTitle !== info.title ||
        prevVidId !== (tab.activeYtVideo?.videoId ?? null))
    ) {
      emitWebState();
    }
  };

  const cached = ytResolvedChannelCache.get(key);
  if (cached) {
    applyResolved(cached);
    return;
  }
  if (ytResolvingKeys.has(key)) return;
  ytResolvingKeys.add(key);

  const contentSession = getActiveContentSession() ?? session.defaultSession;
  const state = getActiveChannelsState();
  void resolveYouTubeChannelInput(
    (u, init) => contentSession.fetch(u, init),
    key,
    state.hideShorts,
  )
    .then((resolved) => {
      const info = {
        channelId: resolved.channelId,
        title: resolved.channelTitle || resolved.channelId,
        ...(resolved.avatarUrl ? { avatarUrl: resolved.avatarUrl } : {}),
      };
      cacheResolvedYtChannel(key, info);
      cacheResolvedYtChannel(`https://www.youtube.com/channel/${info.channelId}`, info);
      const wc = getLiveWebContents(tab);
      if (!wc) return;
      const nowUrl = wc.getURL();
      const nowVid = extractYouTubeVideoId(nowUrl);
      const reqVid = extractYouTubeVideoId(key);
      // Avoid writing stale result if the user navigated to a different video while fetching
      if (reqVid && nowVid !== reqVid) return;
      applyResolved(info);
    })
    .catch(() => {
      // Ignore transient resolution errors
    })
    .finally(() => {
      ytResolvingKeys.delete(key);
    });
}

async function handleYouTubeInterceptedAction(
  tab: ManagedTab,
  action: 'subscribe' | 'watch-later',
): Promise<void> {
  if (incognitoActive || !activeProfileId) return;
  const wc = getLiveWebContents(tab);
  const contentSession = getActiveContentSession() ?? session.defaultSession;
  const state = getActiveChannelsState();

  const resolveCurrentChannelIfMissing = async (): Promise<{
    channelId: string;
    title: string;
  } | null> => {
    if (tab.activeYtChannel && isValidChannelId(tab.activeYtChannel.channelId)) {
      return tab.activeYtChannel;
    }
    if (!wc) return null;
    const rawUrl = wc.getURL();
    if (!rawUrl) return null;
    const cached = ytResolvedChannelCache.get(rawUrl);
    if (cached) {
      tab.activeYtChannel = { channelId: cached.channelId, title: cached.title };
      return tab.activeYtChannel;
    }
    try {
      const resolved = await resolveYouTubeChannelInput(
        (u, init) => contentSession.fetch(u, init),
        rawUrl,
        state.hideShorts,
      );
      const info = {
        channelId: resolved.channelId,
        title: resolved.channelTitle || resolved.channelId,
        ...(resolved.avatarUrl ? { avatarUrl: resolved.avatarUrl } : {}),
      };
      cacheResolvedYtChannel(rawUrl, info);
      tab.activeYtChannel = { channelId: info.channelId, title: info.title };
      emitWebState();
      return tab.activeYtChannel;
    } catch {
      return null;
    }
  };

  if (action === 'subscribe') {
    const ch = await resolveCurrentChannelIfMissing();
    if (!ch || !isValidChannelId(ch.channelId)) return;
    const exists = state.channels.some((c) => c.channelId === ch.channelId);
    if (exists) {
      const nextState: YtChannelsStatePayload = {
        ...state,
        channels: state.channels.filter((c) => c.channelId !== ch.channelId),
        videos: state.videos.filter((v) => v.channelId !== ch.channelId),
      };
      saveActiveChannelsState(nextState);
      emitChannelsState(nextState);
      emitWebState();
      emitChannelsActionToast('unfollowed');
      return;
    }
    if (state.channels.length >= MAX_YT_CHANNELS) return;
    let resolvedTitle = ch.title || ch.channelId;
    let avatarUrl: string | undefined;
    let initialVideos: YtFeedVideo[] = [];
    try {
      const [feed, fetchedAvatar] = await Promise.all([
        fetchChannelFeed((u, init) => contentSession.fetch(u, init), ch.channelId, state.hideShorts),
        fetchChannelAvatar((u, init) => contentSession.fetch(u, init), ch.channelId),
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
    saveActiveChannelsState(nextState);
    emitChannelsState(nextState);
    emitWebState();
    emitChannelsActionToast('followed');
    return;
  }

  let vid = tab.activeYtVideo;
  if (!vid && wc) {
    const rawUrl = wc.getURL();
    const videoId = extractYouTubeVideoId(rawUrl);
    if (videoId) {
      const ch = await resolveCurrentChannelIfMissing();
      if (ch) {
        const cleanTitle = cleanYouTubePageTitle(wc.getTitle());
        vid = {
          videoId,
          channelId: ch.channelId,
          channelTitle: ch.title,
          title: cleanTitle || videoId,
        };
        tab.activeYtVideo = vid;
      }
    }
  }
  if (!vid) return;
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
  saveActiveChannelsState(nextState);
  emitChannelsState(nextState);
  emitWebState();
  emitChannelsActionToast(exists ? 'removed-watch-later' : 'saved-watch-later');
}

function installYouTubeActionHook(wc: WebContents): void {
  if (wc.isDestroyed()) return;
  const script = `(() => {
    if (window.__genettaYtHooked) return;
    window.__genettaYtHooked = true;
    const lastFired = { subscribe: 0, 'watch-later': 0 };
    const currentState = { subscribed: false, saved: false };
    const SAVE_TERMS = [
      'guardar', 'save', 'ver más tarde', 'watch later', 'añadir a',
      'add to playlist', 'lista de reproducción', 'enregistrer', 'speichern',
      'salva', 'salvar', 'opslaan', 'zapisz', 'сохранить', 'kaydet', '保存', '저장', 'حفظ'
    ];
    const EXCLUDE_TERMS = [
      'descargar', 'download', 'compartir', 'share', 'clip', 'recortar',
      'gracias', 'thanks', 'denunciar', 'report', 'transcripción', 'transcript'
    ];
    const SUBSCRIBE_SELECTOR = [
      'ytd-subscribe-button-renderer button',
      'ytd-subscribe-button-renderer tp-yt-paper-button',
      'yt-subscribe-button-view-model button',
      '#subscribe-button button',
      'button[aria-label*="Suscrib" i]',
      'button[aria-label*="Subscrib" i]',
      'button[aria-label*="Abonn" i]'
    ].join(', ');
    const SAVE_CANDIDATE_SELECTOR = [
      'button',
      'tp-yt-paper-item',
      'ytd-menu-service-item-renderer',
      'yt-list-item-view-model',
      'ytd-thumbnail-overlay-toggle-button-renderer',
      'ytd-button-renderer',
      'yt-button-view-model',
      '[role="menuitem"]',
      '[role="button"]'
    ].join(', ');
    const SAVE_CONTAINER_SELECTOR = [
      'ytd-watch-metadata',
      '#actions',
      '#top-level-buttons-computed',
      'ytd-menu-renderer',
      'ytd-menu-popup-renderer',
      'tp-yt-iron-dropdown',
      'ytd-popup-container',
      'yt-sheet-view-model',
      'ytd-thumbnail-overlay-toggle-button-renderer'
    ].join(', ');

    if (!document.getElementById('genetta-yt-btn-style')) {
      const style = document.createElement('style');
      style.id = 'genetta-yt-btn-style';
      style.textContent = \`
        [data-genetta-subscribed="true"] {
          background: rgba(255, 255, 255, 0.16) !important;
          color: #f1f1f1 !important;
          border: 1px solid rgba(255, 255, 255, 0.24) !important;
        }
        html[dark] [data-genetta-subscribed="true"],
        [dark] [data-genetta-subscribed="true"] {
          background: rgba(255, 255, 255, 0.14) !important;
          color: #f1f1f1 !important;
        }
        [data-genetta-saved="true"] {
          background: rgba(225, 76, 121, 0.22) !important;
          color: #ff8fb1 !important;
          border: 1px solid rgba(225, 76, 121, 0.65) !important;
        }
      \`;
      (document.head || document.documentElement).appendChild(style);
    }

    function setButtonText(el, nextText) {
      const target =
        el.querySelector('.yt-spec-button-shape-next__button-text-content') ||
        el.querySelector('yt-formatted-string') ||
        el.querySelector('span.yt-core-attributed-string') ||
        null;
      if (target && target.textContent !== nextText) {
        target.textContent = nextText;
      } else if (!target) {
        const spans = el.querySelectorAll('span');
        for (const s of spans) {
          if (s.children.length === 0 && (s.textContent || '').trim()) {
            if (s.textContent !== nextText) s.textContent = nextText;
            break;
          }
        }
      }
    }

    function matchesSaveElement(el) {
      if (!el.closest(SAVE_CONTAINER_SELECTOR)) return false;
      const aria = el.getAttribute('aria-label') || '';
      const txt = el.textContent || '';
      const label = (aria + ' ' + txt).replace(/\\s+/g, ' ').trim().toLowerCase();
      if (!label) return false;
      if (EXCLUDE_TERMS.some((term) => label.includes(term))) return false;
      return SAVE_TERMS.some((term) => label.includes(term));
    }

    function applyVisualState() {
      const isEs = (document.documentElement.lang || 'en').toLowerCase().startsWith('es');
      const subText = currentState.subscribed
        ? (isEs ? 'Suscrito ✓' : 'Subscribed ✓')
        : (isEs ? 'Suscribirse' : 'Subscribe');
      const saveText = currentState.saved
        ? (isEs ? 'Guardado ✓' : 'Saved ✓')
        : (isEs ? 'Guardar' : 'Save');

      const subBtns = document.querySelectorAll(SUBSCRIBE_SELECTOR);
      for (const btn of subBtns) {
        btn.setAttribute('data-genetta-subscribed', currentState.subscribed ? 'true' : 'false');
        setButtonText(btn, subText);
      }
      const inlineSaves = document.querySelectorAll(
        'ytd-watch-metadata button, #actions button, #top-level-buttons-computed button, ytd-watch-metadata ytd-button-renderer button, ytd-watch-metadata yt-button-view-model button'
      );
      for (const btn of inlineSaves) {
        const alreadyTagged = btn.hasAttribute('data-genetta-saved');
        if (!alreadyTagged && !matchesSaveElement(btn)) continue;
        btn.setAttribute('data-genetta-saved', currentState.saved ? 'true' : 'false');
        setButtonText(btn, saveText);
      }
    }

    window.__genettaSyncYtButtons = (next) => {
      if (next && typeof next === 'object') {
        if (typeof next.subscribed === 'boolean') currentState.subscribed = next.subscribed;
        if (typeof next.saved === 'boolean') currentState.saved = next.saved;
      }
      applyVisualState();
    };

    function detectAction(event) {
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [event.target];
      for (const node of path) {
        if (!(node instanceof Element)) continue;
        const subBtn = node.matches(SUBSCRIBE_SELECTOR) ? node : node.closest(SUBSCRIBE_SELECTOR);
        if (subBtn) {
          return { kind: 'subscribe', el: subBtn, inPopup: false };
        }
      }
      for (const node of path) {
        if (!(node instanceof Element)) continue;
        const candidate = node.matches(SAVE_CANDIDATE_SELECTOR)
          ? node
          : node.closest(SAVE_CANDIDATE_SELECTOR);
        if (!candidate) continue;
        const alreadyTagged = candidate.hasAttribute('data-genetta-saved');
        if (!alreadyTagged && !matchesSaveElement(candidate)) continue;
        const inPopup = Boolean(
          candidate.closest('tp-yt-iron-dropdown, ytd-popup-container, yt-sheet-view-model')
        );
        return { kind: 'watch-later', el: candidate, inPopup };
      }
      return null;
    }

    function onEvent(event) {
      const match = detectAction(event);
      if (!match) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (event.type !== 'click') return;
      const now = Date.now();
      if (now - lastFired[match.kind] < 400) return;
      lastFired[match.kind] = now;
      if (match.kind === 'subscribe') {
        currentState.subscribed = !currentState.subscribed;
      } else {
        currentState.saved = !currentState.saved;
      }
      applyVisualState();
      console.info('__GENETTA_YT_ACTION__:' + match.kind);
      if (match.inPopup) {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
      }
    }

    document.addEventListener('pointerdown', onEvent, true);
    document.addEventListener('mousedown', onEvent, true);
    document.addEventListener('mouseup', onEvent, true);
    document.addEventListener('click', onEvent, true);
    applyVisualState();
  })();`;
  void wc.executeJavaScript(script, true).catch(() => {});
}

function inspectTabContext(tab: ManagedTab, checkDom: boolean): void {
  const wc = getLiveWebContents(tab);
  if (!wc) return;
  const rawUrl = wc.getURL();
  let parsed: URL | null = null;
  try {
    parsed = new URL(rawUrl);
  } catch {
    parsed = null;
  }
  const host = parsed?.hostname.toLowerCase() ?? '';
  const prevBlocked = Boolean(tab.googleLoginBlocked);
  const prevIsYt = Boolean(tab.isOnYouTube);
  const prevChId = tab.activeYtChannel?.channelId ?? null;
  const prevChTitle = tab.activeYtChannel?.title ?? null;
  const prevVidId = tab.activeYtVideo?.videoId ?? null;

  const updateActiveVideo = (videoTitleOverride?: string, allowWcTitleFallback = false) => {
    if (!tab.isOnYouTube || incognitoActive || !parsed) {
      tab.activeYtVideo = null;
      return;
    }
    const vid = extractYouTubeVideoId(rawUrl);
    if (vid && tab.activeYtChannel) {
      const cleanTitle =
        cleanYouTubePageTitle(videoTitleOverride || '') ||
        (allowWcTitleFallback ? cleanYouTubePageTitle(wc.getTitle()) : '');
      tab.activeYtVideo = {
        videoId: vid,
        channelId: tab.activeYtChannel.channelId,
        channelTitle: tab.activeYtChannel.title,
        title: cleanTitle || vid,
      };
      recordYtWatchAuto(tab);
    } else if (!vid) {
      tab.activeYtVideo = null;
    }
  };

  if (host === 'accounts.google.com') {
    tab.isOnYouTube = false;
    tab.activeYtChannel = null;
    tab.activeYtVideo = null;
    if (parsed && /\/rejected/i.test(parsed.pathname)) {
      tab.googleLoginBlocked = true;
    } else if (!checkDom) {
      tab.googleLoginBlocked = false;
    }
    if (checkDom && !tab.googleLoginBlocked) {
      void wc
        .executeJavaScript(
          'Boolean(document.querySelector(\'a[href*="7675428"]\'))',
          true,
        )
        .then((matched) => {
          if (wc.isDestroyed()) return;
          const next = Boolean(matched);
          if (Boolean(tab.googleLoginBlocked) !== next) {
            tab.googleLoginBlocked = next;
            if (tab.id === activeTabId) {
              googleLoginBannerDismissed = false;
              updateWebViewBounds();
              emitWebState();
            }
          }
        })
        .catch(() => {});
    }
  } else {
    tab.googleLoginBlocked = false;
    const isYt =
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com';
    tab.isOnYouTube = isYt;
    if (!isYt || incognitoActive) {
      tab.activeYtChannel = null;
      tab.activeYtVideo = null;
    } else if (parsed) {
      const urlVid = extractYouTubeVideoId(rawUrl);
      if (urlVid !== (tab.activeYtVideo?.videoId ?? null)) {
        tab.activeYtChannel = null;
        tab.activeYtVideo = null;
      }
      if (parsed.pathname === '/results') {
        const searchQuery = parsed.searchParams.get('search_query');
        if (searchQuery) {
          recordYtSearchAuto(tab, searchQuery);
        }
      }
      const chMatch = parsed.pathname.match(/^\/channel\/(UC[a-zA-Z0-9_-]{20,26})(?:\/|$)/);
      if (chMatch && isValidChannelId(chMatch[1])) {
        const cleanTitle = wc
          .getTitle()
          .replace(/\s*-\s*YouTube$/i, '')
          .trim()
          .slice(0, 120);
        tab.activeYtChannel = {
          channelId: chMatch[1],
          title: cleanTitle || chMatch[1],
        };
        tab.activeYtVideo = null;
      } else if (checkDom) {
        const isWatchOrShorts =
          parsed.pathname === '/watch' || parsed.pathname.startsWith('/shorts/');
        const isChannelPath = /^\/(?:@[^/]+|c\/[^/]+|user\/[^/]+)/.test(parsed.pathname);
        void wc
          .executeJavaScript(
            `(() => {
              const href = location.href;
              let currentVideoId = null;
              try {
                const u = new URL(href);
                if (u.pathname === '/watch') currentVideoId = u.searchParams.get('v');
                else if (u.pathname.startsWith('/shorts/')) {
                  currentVideoId = u.pathname.slice('/shorts/'.length).split('/')[0] || null;
                }
              } catch {}
              const chRe = /\\/channel\\/(UC[a-zA-Z0-9_-]{20,26})/;
              const idRe = /^UC[a-zA-Z0-9_-]{20,26}$/;
              const h1TitleEl = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, ytd-watch-metadata h1 yt-formatted-string, #title h1 yt-formatted-string, ytd-watch-metadata h1');
              const rawDocTitle = document.title.replace(/^\\(\\d+\\)\\s*/, '').replace(/\\s*-\\s*YouTube$/i, '').trim();
              const cleanDocTitle = /^youtube$/i.test(rawDocTitle) ? '' : rawDocTitle;
              const fallbackTitle = (
                (h1TitleEl && h1TitleEl.textContent) ||
                cleanDocTitle
              ).trim();

              if (currentVideoId) {
                const flexy = document.querySelector('ytd-watch-flexy');
                const flexyVidAttr = flexy && flexy.getAttribute('video-id');
                const flexyDetails = flexy && flexy.playerData && flexy.playerData.videoDetails;
                if (flexyDetails && flexyDetails.videoId === currentVideoId && idRe.test(flexyDetails.channelId || '')) {
                  return {
                    pending: false,
                    id: flexyDetails.channelId,
                    name: String(flexyDetails.author || '').trim(),
                    videoTitle: String(flexyDetails.title || fallbackTitle || '').trim(),
                    ownerHandleHref: null
                  };
                }
                const ipr = window.ytInitialPlayerResponse && window.ytInitialPlayerResponse.videoDetails;
                if (ipr && ipr.videoId === currentVideoId && idRe.test(ipr.channelId || '')) {
                  return {
                    pending: false,
                    id: ipr.channelId,
                    name: String(ipr.author || '').trim(),
                    videoTitle: String(ipr.title || fallbackTitle || '').trim(),
                    ownerHandleHref: null
                  };
                }
                if (flexyVidAttr && flexyVidAttr !== currentVideoId) {
                  return {
                    pending: true,
                    id: null,
                    name: '',
                    videoTitle: '',
                    ownerHandleHref: null
                  };
                }
                const owner = document.querySelector('ytd-video-owner-renderer');
                const ownerRun = owner && owner.data && owner.data.title && owner.data.title.runs && owner.data.title.runs[0];
                const ownerBrowseId = ownerRun && ownerRun.navigationEndpoint && ownerRun.navigationEndpoint.browseEndpoint && ownerRun.navigationEndpoint.browseEndpoint.browseId;
                if (ownerBrowseId && idRe.test(ownerBrowseId)) {
                  return {
                    pending: false,
                    id: ownerBrowseId,
                    name: String(ownerRun.text || '').trim(),
                    videoTitle: fallbackTitle,
                    ownerHandleHref: null
                  };
                }
                const ownerLink = document.querySelector('ytd-video-owner-renderer a[href*="/channel/UC"], ytd-channel-name a[href*="/channel/UC"]');
                if (ownerLink) {
                  const m = (ownerLink.getAttribute('href') || '').match(chRe);
                  if (m && idRe.test(m[1])) {
                    return {
                      pending: false,
                      id: m[1],
                      name: (ownerLink.textContent || '').trim(),
                      videoTitle: fallbackTitle,
                      ownerHandleHref: null
                    };
                  }
                }
                const metaVid = document.querySelector('meta[itemprop="videoId"]');
                const metaVidMatches = Boolean(metaVid && metaVid.getAttribute('content') === currentVideoId);
                const metaCh = document.querySelector('meta[itemprop="channelId"]');
                if (metaVidMatches && metaCh) {
                  const id = metaCh.getAttribute('content') || '';
                  if (idRe.test(id)) {
                    const nameEl = document.querySelector('ytd-channel-name a, #owner #channel-name a, [itemprop="author"] link[itemprop="name"]');
                    const name = nameEl ? (nameEl.textContent || nameEl.getAttribute('content') || '').trim() : '';
                    return {
                      pending: false,
                      id,
                      name,
                      videoTitle: fallbackTitle,
                      ownerHandleHref: null
                    };
                  }
                }
                const handleLink = document.querySelector('ytd-video-owner-renderer a[href^="/@"], ytd-channel-name a[href^="/@"]');
                const ownerHandleHref = handleLink ? (handleLink.getAttribute('href') || '').split('?')[0] : null;
                return {
                  pending: false,
                  id: null,
                  name: handleLink ? (handleLink.textContent || '').trim() : '',
                  videoTitle: fallbackTitle,
                  ownerHandleHref: ownerHandleHref && ownerHandleHref.startsWith('/@') ? ownerHandleHref : null
                };
              }

              const browse = document.querySelector('ytd-browse[page-subtype="channels"]');
              const metaRenderer =
                (browse && browse.data && browse.data.metadata && browse.data.metadata.channelMetadataRenderer) ||
                (browse && browse.__data && browse.__data.data && browse.__data.data.metadata && browse.__data.data.metadata.channelMetadataRenderer);
              if (metaRenderer && idRe.test(metaRenderer.externalId || '')) {
                return {
                  pending: false,
                  id: metaRenderer.externalId,
                  name: String(metaRenderer.title || '').trim(),
                  videoTitle: '',
                  ownerHandleHref: null
                };
              }
              const header = document.querySelector('ytd-c4-tabbed-header-renderer');
              const headerChId =
                (header && header.data && header.data.channelId) ||
                (header && header.__data && header.__data.data && header.__data.data.channelId);
              if (headerChId && idRe.test(headerChId)) {
                return {
                  pending: false,
                  id: headerChId,
                  name: document.title.replace(/\\s*-\\s*YouTube$/i, '').trim(),
                  videoTitle: '',
                  ownerHandleHref: null
                };
              }
              const canon = document.querySelector('link[rel="canonical"]');
              if (canon) {
                const m = (canon.getAttribute('href') || '').match(chRe);
                if (m && idRe.test(m[1])) {
                  return {
                    pending: false,
                    id: m[1],
                    name: document.title.replace(/\\s*-\\s*YouTube$/i, '').trim(),
                    videoTitle: '',
                    ownerHandleHref: null
                  };
                }
              }
              return { pending: false, id: null, name: '', videoTitle: '', ownerHandleHref: null };
            })()`,
            true,
          )
          .then((res) => {
            if (wc.isDestroyed()) return;
            if (extractYouTubeVideoId(wc.getURL()) !== urlVid) return;
            const rec = res && typeof res === 'object' ? (res as Record<string, unknown>) : null;
            if (rec?.pending === true) {
              if (isWatchOrShorts) {
                resolveTabYouTubeChannelFallback(tab, rawUrl);
              }
              return;
            }
            const rawId = typeof rec?.id === 'string' ? rec.id : '';
            const rawName = typeof rec?.name === 'string' ? rec.name.trim().slice(0, 120) : '';
            const rawVideoTitle =
              typeof rec?.videoTitle === 'string' ? rec.videoTitle.trim().slice(0, 200) : '';
            const ownerHandleHref =
              typeof rec?.ownerHandleHref === 'string' && rec.ownerHandleHref.startsWith('/@')
                ? rec.ownerHandleHref
                : null;

            const info = isValidChannelId(rawId)
              ? {
                  channelId: rawId,
                  title: rawName || rawId,
                }
              : null;

            if (!info && (isWatchOrShorts || isChannelPath || ownerHandleHref)) {
              const target = ownerHandleHref
                ? `https://www.youtube.com${ownerHandleHref}`
                : rawUrl;
              resolveTabYouTubeChannelFallback(tab, target, rawVideoTitle || undefined);
              return;
            }

            const curId = tab.activeYtChannel?.channelId ?? null;
            const curTitle = tab.activeYtChannel?.title ?? null;
            const prevV = tab.activeYtVideo?.videoId ?? null;
            if ((info?.channelId ?? null) !== curId || (info?.title ?? null) !== curTitle) {
              tab.activeYtChannel = info;
            }
            updateActiveVideo(rawVideoTitle || undefined, urlVid !== null && Boolean(rawVideoTitle));
            syncYouTubePageButtons(tab);
            if (
              tab.id === activeTabId &&
              ((info?.channelId ?? null) !== curId ||
                (info?.title ?? null) !== curTitle ||
                (tab.activeYtVideo?.videoId ?? null) !== prevV)
            ) {
              emitWebState();
            }
          })
          .catch(() => {});
      }
    }
  }

  const changed =
    prevBlocked !== Boolean(tab.googleLoginBlocked) ||
    prevIsYt !== Boolean(tab.isOnYouTube) ||
    prevChId !== (tab.activeYtChannel?.channelId ?? null) ||
    prevChTitle !== (tab.activeYtChannel?.title ?? null) ||
    prevVidId !== (tab.activeYtVideo?.videoId ?? null);
  if (changed && tab.id === activeTabId) {
    if (tab.googleLoginBlocked && !prevBlocked) {
      googleLoginBannerDismissed = false;
    }
    updateWebViewBounds();
    emitWebState();
  }
}

function getActiveTabBounds(): { width: number; height: number } {
  if (activeTabId) {
    const tab = tabs.get(activeTabId);
    if (tab && !tab.view.webContents.isDestroyed()) {
      const b = tab.view.getBounds();
      if (b.width > 0 && b.height > 0) {
        return { width: b.width, height: b.height };
      }
    }
  }
  if (!mainWindow || mainWindow.isDestroyed()) return { width: 1280, height: 800 };
  const [width, height] = mainWindow.getContentSize();
  const isFs = mainWindow.isFullScreen();
  const topOffset = getTopOffsetForWindow(isFs);
  const rightOffset = !pipMode && (mediaPanelOpen || multiViewPanelOpen) ? MEDIA_PANEL_WIDTH : 0;
  return {
    width: Math.max(1, width - rightOffset),
    height: Math.max(1, height - topOffset),
  };
}

function syncOverlayBorders(): void {
  const placed = new Map<string, MultiViewSlotRect>();
  for (const r of lastMultiViewRects) {
    if (r.tabId) placed.set(r.tabId, r);
  }
  const overlayActive = webVisible && !pipMode && isOverlayMultiViewLayout(multiViewLayout);
  for (const tab of tabs.values()) {
    const wc = getLiveWebContents(tab);
    if (!wc) continue;
    const rect = placed.get(tab.id);
    if (overlayActive && rect?.isOverlay) {
      const showActive =
        tab.id === activeTabId &&
        (!overlayFocusIdle || mediaPanelOpen || multiViewPanelOpen || webBarGamepadFocused);
      const borderStyle = showActive
        ? '2px solid #E14C79'
        : '1.5px solid rgba(255,255,255,0.28)';
      const shadowStyle = showActive
        ? 'inset 0 0 0 1px rgba(0,0,0,0.45)'
        : 'inset 0 0 0 1px rgba(0,0,0,0.55)';
      const script = `(() => {
        let el = document.getElementById('__genetta_overlay_frame');
        if (!el) {
          el = document.createElement('div');
          el.id = '__genetta_overlay_frame';
          el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646;box-sizing:border-box;border-radius:4px;transition:border-color 220ms ease,box-shadow 220ms ease;';
          document.documentElement.appendChild(el);
        }
        el.style.border = ${JSON.stringify(borderStyle)};
        el.style.boxShadow = ${JSON.stringify(shadowStyle)};
      })();`;
      wc.executeJavaScript(script, true).catch(() => {});
    } else {
      wc.executeJavaScript(
        `(() => { const el = document.getElementById('__genetta_overlay_frame'); if (el) el.remove(); })();`,
        true,
      ).catch(() => {});
    }
  }
}

function wakeOverlayFocus(): void {
  if (!webVisible || pipMode || !isOverlayMultiViewLayout(multiViewLayout)) {
    overlayFocusIdle = false;
    if (overlayFocusIdleTimer) {
      clearTimeout(overlayFocusIdleTimer);
      overlayFocusIdleTimer = null;
    }
    return;
  }
  overlayFocusIdle = false;
  syncOverlayBorders();
  if (overlayFocusIdleTimer) {
    clearTimeout(overlayFocusIdleTimer);
  }
  overlayFocusIdleTimer = setTimeout(() => {
    overlayFocusIdleTimer = null;
    overlayFocusIdle = true;
    syncOverlayBorders();
  }, 3000);
  overlayFocusIdleTimer.unref();
}

function notifyWebActivity(): void {
  if (!webVisible || multiViewLayout === 'single' || !mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  const now = Date.now();
  if (now - lastWebActivitySentAt < 350) return;
  lastWebActivitySentAt = now;
  wakeOverlayFocus();
  mainWindow.webContents.send('web:activity');
}

function getOrInitCursorPos(tabId: string): { x: number; y: number } {
  const existing = tabCursorPos.get(tabId);
  if (existing) return existing;
  const bounds = getActiveTabBounds();
  const pos = { x: Math.round(bounds.width / 2), y: Math.round(bounds.height / 2) };
  tabCursorPos.set(tabId, pos);
  return pos;
}

function updateVirtualCursorOverlay(wc: Electron.WebContents, x: number, y: number): void {
  const now = Date.now();
  if (now - lastCursorOverlayAt < 16) return;
  lastCursorOverlayAt = now;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const script = `(() => {
    let el = document.getElementById('__genetta_vcursor');
    if (!el) {
      el = document.createElement('div');
      el.id = '__genetta_vcursor';
      el.style.cssText = 'position:fixed;left:0;top:0;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;border:2px solid #E14C79;background:rgba(225,76,121,0.22);pointer-events:none;z-index:2147483647;transition:opacity 200ms ease;';
      document.documentElement.appendChild(el);
    }
    el.style.transform = 'translate(${rx}px, ${ry}px)';
    el.style.opacity = '1';
    clearTimeout(window.__genettaCursorTimer);
    window.__genettaCursorTimer = setTimeout(() => {
      if (el) el.style.opacity = '0';
    }, 2500);
  })();`;
  wc.executeJavaScript(script, true).catch(() => {});
}

function cycleTab(delta: -1 | 1): void {
  if (tabOrder.length <= 1 || !activeTabId) return;
  const idx = tabOrder.indexOf(activeTabId);
  if (idx === -1) return;
  const nextIdx = (idx + delta + tabOrder.length) % tabOrder.length;
  activeTabId = tabOrder[nextIdx];
  webVisible = true;
  updateWebViewBounds();
  emitWebState();
}

function handleGamepadWebButton(btn: GamepadWebButton): void {
  if (!webVisible || !activeTabId) return;
  notifyWebActivity();
  const tab = tabs.get(activeTabId);
  if (!tab || tab.view.webContents.isDestroyed()) return;
  const wc = tab.view.webContents;

  if (btn === 'click') {
    const bounds = getActiveTabBounds();
    const pos = getOrInitCursorPos(tab.id);
    pos.x = Math.max(0, Math.min(bounds.width - 1, pos.x));
    pos.y = Math.max(0, Math.min(bounds.height - 1, pos.y));
    const x = Math.round(pos.x);
    const y = Math.round(pos.y);
    wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
    wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
    return;
  }
  if (btn === 'back') {
    if (mainWindow?.isFullScreen()) {
      setFullscreenMode(false);
    } else if (wc.navigationHistory.canGoBack()) {
      wc.navigationHistory.goBack();
    }
    return;
  }
  if (btn === 'play-pause') {
    void controlMedia(wc, 'toggle-play').then((handled) => {
      if (!handled && !wc.isDestroyed()) {
        wc.sendInputEvent({ type: 'keyDown', keyCode: 'Space' });
        wc.sendInputEvent({ type: 'char', keyCode: ' ' });
        wc.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
      }
    });
    return;
  }
  if (btn === 'toggle-panel') {
    if (pipMode) return;
    mediaPanelOpen = !mediaPanelOpen;
    if (mediaPanelOpen) {
      multiViewPanelOpen = false;
      webBarGamepadFocused = false;
    }
    updateWebViewBounds();
    emitWebState();
    if (mediaPanelOpen) {
      mainWindow?.webContents.focus();
    } else if (activeTabId) {
      const activeTab = tabs.get(activeTabId);
      if (activeTab && !activeTab.view.webContents.isDestroyed()) {
        activeTab.view.webContents.focus();
      }
    }
    return;
  }
  if (btn === 'prev-tab' || btn === 'next-tab') {
    const dir: 'prev' | 'next' = btn === 'next-tab' ? 'next' : 'prev';
    if (!pipMode && !webBarVisible) {
      webBarVisible = true;
      webBarRevealedForGamepad = true;
    }
    mediaPanelOpen = false;
    multiViewPanelOpen = false;
    webBarGamepadFocused = true;
    updateWebViewBounds();
    emitWebState();
    mainWindow?.webContents.focus();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('gamepad:webbar-enter', dir);
    }
    return;
  }
  if (btn === 'home') {
    returnToHome();
    return;
  }
  if (btn === 'fullscreen') {
    if (mainWindow) {
      setFullscreenMode(!mainWindow.isFullScreen());
    }
    return;
  }
  if (btn === 'toggle-pip') {
    if (!pipMode && (isGamingMode() || multiViewLayout !== 'single')) return;
    setPipMode(!pipMode);
    return;
  }

  const arrowMap: Record<string, string> = {
    'dpad-up': 'Up',
    'dpad-down': 'Down',
    'dpad-left': 'Left',
    'dpad-right': 'Right',
  };
  const keyCode = arrowMap[btn];
  if (keyCode) {
    wc.sendInputEvent({ type: 'keyDown', keyCode });
    wc.sendInputEvent({ type: 'keyUp', keyCode });
  }
}

function startGamepad(): void {
  if (gamepad) return;
  gamepad = new LinuxGamepad(
    {
      isWebActive: () =>
        webVisible &&
        Boolean(activeTabId) &&
        !mediaPanelOpen &&
        !multiViewPanelOpen &&
        !webBarGamepadFocused,
      onUiAction: (action) => {
        notifyWebActivity();
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('gamepad:action', action);
        }
      },
      onLogicalButton: (button, info) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('gamepad:logical-button', { button, info });
        }
      },
      onWebMove: (dx, dy) => {
        if (!webVisible || !activeTabId) return;
        notifyWebActivity();
        const tab = tabs.get(activeTabId);
        if (!tab || tab.view.webContents.isDestroyed()) return;
        const bounds = getActiveTabBounds();
        const pos = getOrInitCursorPos(tab.id);
        pos.x = Math.max(0, Math.min(bounds.width - 1, pos.x + dx));
        pos.y = Math.max(0, Math.min(bounds.height - 1, pos.y + dy));
        const wc = tab.view.webContents;
        wc.sendInputEvent({
          type: 'mouseMove',
          x: Math.round(pos.x),
          y: Math.round(pos.y),
        });
        updateVirtualCursorOverlay(wc, pos.x, pos.y);
      },
      onWebScroll: (dy) => {
        if (!webVisible || !activeTabId) return;
        const tab = tabs.get(activeTabId);
        if (!tab || tab.view.webContents.isDestroyed()) return;
        const pos = getOrInitCursorPos(tab.id);
        tab.view.webContents.sendInputEvent({
          type: 'mouseWheel',
          x: Math.round(pos.x),
          y: Math.round(pos.y),
          deltaX: 0,
          deltaY: Math.round(dy),
        });
      },
      onWebButton: handleGamepadWebButton,
    },
    isSteamOS(),
    store.getSettings().gamepad,
  );
  gamepad.start();
}

function getProfileSession(profileId: string): Electron.Session {
  return session.fromPartition(`persist:profile-${profileId}`);
}

function applyWebRtcPolicyToOpenTabs(restricted: boolean): void {
  const policy = restricted ? 'disable_non_proxied_udp' : 'default';
  for (const tab of tabs.values()) {
    const wc = getLiveWebContents(tab);
    if (wc) {
      wc.setWebRTCIPHandlingPolicy(policy);
    }
  }
}

function buildActiveVpnInfo(): ProfileVpnInfo {
  const binaryAvailable = vpnManager?.getBinaryAvailable() ?? false;
  if (incognitoActive || !activeProfileId) {
    return {
      configured: false,
      enabled: false,
      status: 'unconfigured',
      binaryAvailable,
      pinProtected: false,
    };
  }
  const { record, enabled } = store.getProfileVpnRecord(activeProfileId);
  if (!record) {
    return {
      configured: false,
      enabled: false,
      status: 'unconfigured',
      binaryAvailable,
      pinProtected: false,
    };
  }
  const isThisActive = vpnManager?.getActiveProfileId() === activeProfileId;
  const status = isThisActive
    ? (vpnManager?.getStatus() ?? 'disconnected')
    : vpnTransientError
      ? 'killswitch-error'
      : 'disconnected';
  const error = isThisActive ? vpnManager?.getLastError() : vpnTransientError;
  return {
    configured: true,
    enabled,
    status,
    endpoint: record.endpoint,
    address: record.address,
    error,
    binaryAvailable,
    pinProtected: record.pinProtected,
  };
}

async function startVpnForProfile(
  profileId: string,
  pin?: string | null,
): Promise<{ ok: boolean; error?: string }> {
  const { record } = store.getProfileVpnRecord(profileId);
  if (!record || !vpnManager) {
    return { ok: false, error: 'not-configured' };
  }
  const contentSession = getProfileSession(profileId);
  let plainConf: string;
  try {
    plainConf = decryptVpnConf(record, app.getPath('userData'), pin);
  } catch (err) {
    vpnTransientError = err instanceof Error ? err.message : 'decrypt-failed';
    // Fail closed if VPN was enabled for this profile.
    await contentSession.setProxy({
      proxyRules: 'socks5://127.0.0.1:9',
      proxyBypassRules: '',
    });
    applyWebRtcPolicyToOpenTabs(true);
    emitAppState();
    emitWebState();
    return { ok: false, error: vpnTransientError };
  }

  vpnTransientError = undefined;
  applyWebRtcPolicyToOpenTabs(true);
  const ok = await vpnManager.startForProfile(profileId, plainConf, contentSession);
  return ok ? { ok: true } : { ok: false, error: vpnManager.getLastError() };
}

async function autoStartVpnIfEnabled(
  profileId: string,
  pin?: string | null,
): Promise<void> {
  const { record, enabled } = store.getProfileVpnRecord(profileId);
  if (!record || !enabled) return;
  await startVpnForProfile(profileId, pin);
}

function buildAppState(): AppStatePayload {
  return {
    settings: store.getSettings(),
    profiles: store.getProfileSummaries(),
    activeProfileId,
    versions: {
      app: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
    },
    widevineStatus,
    // Electron's GPUFeatureStatus is an interface without an index signature; IPC serializes it as string map.
    gpuFeatureStatus: app.getGPUFeatureStatus() as unknown as Record<string, string>,
    isSteamOS: isSteamOS(),
    isGamingMode: isGamingMode(),
    isAddedToSteam: isSteamOS() ? isAddedToSteam() : false,
    isIncognito: incognitoActive,
    blockedRequestsCount,
    vpn: buildActiveVpnInfo(),
  };
}

function stopProgressTimer(): void {
  if (progressTimerHandle) {
    clearInterval(progressTimerHandle);
    progressTimerHandle = null;
  }
}

function stopHomeMediaTimer(): void {
  if (homeMediaTimerHandle) {
    clearInterval(homeMediaTimerHandle);
    homeMediaTimerHandle = null;
  }
}

async function pollHomeMediaProgress(): Promise<void> {
  if (
    webVisible ||
    homeMediaPolling ||
    tabs.size === 0 ||
    !mainWindow ||
    mainWindow.isDestroyed()
  ) {
    return;
  }
  homeMediaPolling = true;
  try {
    let dirty = false;
    for (const tab of tabs.values()) {
      const wc = getLiveWebContents(tab);
      if (!wc) continue;
      if (!tab.hasPlayedMedia && !wc.isCurrentlyAudible()) continue;
      const prog = await readLiveMediaProgress(wc);
      if (prog && !prog.paused && !tab.hasPlayedMedia) {
        tab.hasPlayedMedia = true;
        dirty = true;
      }
      const prev = tab.mediaProgress ?? null;
      const changed =
        (prev === null) !== (prog === null) ||
        (prev !== null &&
          prog !== null &&
          (Math.floor(prev.currentTime) !== Math.floor(prog.currentTime) ||
            Math.floor(prev.duration) !== Math.floor(prog.duration) ||
            prev.paused !== prog.paused ||
            prev.isLive !== prog.isLive));
      if (changed) {
        tab.mediaProgress = prog;
        dirty = true;
      }
    }
    if (dirty && !webVisible) {
      emitWebState();
    }
  } finally {
    homeMediaPolling = false;
  }
}

function syncHomeMediaTimer(): void {
  if (!webVisible && tabs.size > 0 && mainWindow && !mainWindow.isDestroyed()) {
    if (!homeMediaTimerHandle) {
      homeMediaTimerHandle = setInterval(() => {
        void pollHomeMediaProgress();
      }, 1000);
      homeMediaTimerHandle.unref();
      void pollHomeMediaProgress();
    }
  } else {
    stopHomeMediaTimer();
  }
}

function getLiveWebContents(
  tab: ManagedTab | undefined,
): Electron.WebContents | null {
  if (!tab) return null;
  const wc = tab.view?.webContents;
  if (!wc || wc.isDestroyed()) return null;
  return wc;
}

async function saveTabProgress(tab: ManagedTab): Promise<void> {
  if (incognitoActive || !activeProfileId) return;
  const wc = getLiveWebContents(tab);
  if (!wc) return;
  const url = wc.getURL();
  if (!url.startsWith('https://') && !url.startsWith('http://')) return;
  const domain = extractDomain(url);
  if (!domain) return;

  const progress = await readPlaybackProgress(wc);
  if (!progress) return;

  const posSec = Math.floor(progress.currentTime);
  const ratio = progress.currentTime / progress.duration;
  if (
    tab.lastSavedPosSec !== undefined &&
    Math.abs(tab.lastSavedPosSec - posSec) < 5 &&
    ratio < 0.95
  ) {
    return;
  }

  const changed = store.upsertContinueWatching(activeProfileId, {
    url,
    title: wc.getTitle() || tab.fallbackTitle || domain,
    domain,
    positionSec: posSec,
    durationSec: Math.floor(progress.duration),
    updatedAt: Date.now(),
  });
  if (changed) {
    tab.lastSavedPosSec = posSec;
    emitAppState();
  }
}

function ensureProgressTimer(): void {
  if (progressTimerHandle) return;
  progressTimerHandle = setInterval(() => {
    for (const tab of tabs.values()) {
      const wc = getLiveWebContents(tab);
      if (!wc) continue;
      if (
        tab.id === activeTabId ||
        wc.isCurrentlyAudible() ||
        lastMultiViewRects.some((r) => r.tabId === tab.id)
      ) {
        void saveTabProgress(tab);
      }
    }
  }, 15_000);
  progressTimerHandle.unref();
}

function scheduleResumeSeek(tab: ManagedTab): void {
  if (!tab.pendingResumePos || tab.pendingResumePos < 5) return;
  const targetSec = tab.pendingResumePos;
  for (const delay of [1000, 2500, 4500, 7500, 11000]) {
    const timer = setTimeout(() => {
      if (!tabs.has(tab.id)) return;
      const wc = getLiveWebContents(tab);
      if (!wc) return;
      if (tab.pendingResumePos !== targetSec) return;
      void seekVideoIfNearStart(wc, targetSec).then((done) => {
        if (done && tab.pendingResumePos === targetSec) {
          tab.pendingResumePos = undefined;
        }
      });
    }, delay);
    timer.unref();
  }
}

function buildResumeUrl(rawUrl: string, resumeSec?: number): string {
  if (!resumeSec || resumeSec < 5) return rawUrl;
  try {
    const u = new URL(rawUrl);
    const isYtWatch =
      (/(^|\.)youtube\.com$/i.test(u.hostname) && u.pathname === '/watch') ||
      /(^|\.)youtu\.be$/i.test(u.hostname);
    if (isYtWatch) {
      u.searchParams.set('t', `${Math.floor(resumeSec)}s`);
      return u.toString();
    }
  } catch {
    // Fall through to rawUrl
  }
  return rawUrl;
}

function stopPowerSaveBlocker(): void {
  if (powerSaveBlockerId !== null) {
    try {
      if (powerSaveBlocker.isStarted(powerSaveBlockerId)) {
        powerSaveBlocker.stop(powerSaveBlockerId);
      }
    } catch {
      // Ignore if already stopped
    }
    powerSaveBlockerId = null;
  }
}

function updatePowerSaveBlocker(): void {
  const enabled = Boolean(store?.getSettings().preventSleepDuringPlayback);
  let anyAudible = false;
  if (enabled) {
    for (const tab of tabs.values()) {
      const wc = getLiveWebContents(tab);
      if (wc && wc.isCurrentlyAudible() && !wc.isAudioMuted()) {
        anyAudible = true;
        break;
      }
    }
  }
  if (enabled && (anyAudible || m3uPlaying || localPlayerPlaying)) {
    if (powerSaveBlockerId === null || !powerSaveBlocker.isStarted(powerSaveBlockerId)) {
      powerSaveBlockerId = powerSaveBlocker.start('prevent-display-sleep');
    }
  } else {
    stopPowerSaveBlocker();
  }
}

function getTabInfo(tab: ManagedTab): WebTabInfo {
  const wc = getLiveWebContents(tab);
  if (!wc) {
    return {
      id: tab.id,
      shortcutId: tab.shortcutId,
      title: tab.fallbackTitle,
      url: '',
      isHttps: true,
      isLoading: false,
      isAudible: false,
      isMuted: false,
      hasPlayedMedia: false,
      canGoBack: false,
      canGoForward: false,
      mediaProgress: tab.mediaProgress ?? null,
    };
  }
  const url = wc.getURL();
  const title = wc.getTitle() || tab.fallbackTitle || extractDomain(url) || url;
  return {
    id: tab.id,
    shortcutId: tab.shortcutId,
    title,
    url,
    isHttps: url.startsWith('https://') || url === '',
    isLoading: wc.isLoading(),
    isAudible: wc.isCurrentlyAudible(),
    isMuted: wc.isAudioMuted(),
    hasPlayedMedia: tab.hasPlayedMedia,
    canGoBack: wc.navigationHistory.canGoBack(),
    canGoForward: wc.navigationHistory.canGoForward(),
    mediaProgress: tab.mediaProgress ?? null,
  };
}

function getActiveDomain(): string | null {
  const activeTab = activeTabId ? tabs.get(activeTabId) : undefined;
  if (!activeTab || activeTab.view.webContents.isDestroyed()) return null;
  return extractDomain(activeTab.view.webContents.getURL());
}

function getActiveFilter(): ImageFilterProfile {
  const domain = getActiveDomain();
  if (!domain) return { ...DEFAULT_IMAGE_FILTER };
  if (incognitoActive) {
    return incognitoFilters.get(domain) ?? { ...DEFAULT_IMAGE_FILTER };
  }
  if (!activeProfileId) return { ...DEFAULT_IMAGE_FILTER };
  return store.getServiceFilter(activeProfileId, domain);
}

function applySavedFilterToTab(tab: ManagedTab): void {
  if (incognitoActive || !activeProfileId) return;
  const wc = getLiveWebContents(tab);
  if (!wc) return;
  const domain = extractDomain(wc.getURL());
  if (!domain) return;
  const filter = store.getServiceFilter(activeProfileId, domain);
  enqueueFilterUpdate(wc, filter);
}

function clearSleepTimer(): void {
  if (sleepTimerHandle) {
    clearTimeout(sleepTimerHandle);
    sleepTimerHandle = null;
  }
  sleepTimerEndsAt = null;
}

function setSleepTimer(minutes: number | null): number | null {
  clearSleepTimer();
  if (typeof minutes === 'number' && Number.isFinite(minutes) && minutes > 0) {
    const ms = Math.round(minutes) * 60_000;
    sleepTimerEndsAt = Date.now() + ms;
    sleepTimerHandle = setTimeout(() => {
      sleepTimerHandle = null;
      sleepTimerEndsAt = null;
      for (const tab of tabs.values()) {
        if (!tab.view.webContents.isDestroyed()) {
          void controlMedia(tab.view.webContents, 'pause');
        }
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('media:sleep-fired');
      }
      emitWebState();
    }, ms);
    sleepTimerHandle.unref();
  }
  emitWebState();
  return sleepTimerEndsAt;
}

function getWebState(): WebStatePayload {
  const tabInfos: WebTabInfo[] = [];
  for (const id of tabOrder) {
    const tab = tabs.get(id);
    if (tab) tabInfos.push(getTabInfo(tab));
  }
  const activeTab = activeTabId ? tabs.get(activeTabId) : undefined;
  const activeUrl =
    activeTab && !activeTab.view.webContents.isDestroyed()
      ? activeTab.view.webContents.getURL()
      : '';
  const activeDomain = activeUrl ? extractDomain(activeUrl) : null;
  const activeFilter = activeDomain
    ? incognitoActive
      ? incognitoFilters.get(activeDomain) ?? { ...DEFAULT_IMAGE_FILTER }
      : activeProfileId
        ? store.getServiceFilter(activeProfileId, activeDomain)
        : { ...DEFAULT_IMAGE_FILTER }
    : { ...DEFAULT_IMAGE_FILTER };
  return {
    visible: webVisible && Boolean(activeTab),
    tabs: tabInfos,
    activeTabId,
    maxTabs: getMaxTabs(),
    barVisible: webBarVisible,
    isFullscreen: mainWindow ? mainWindow.isFullScreen() : false,
    isPip: pipMode,
    isGamingMode: isGamingMode(),
    isIncognito: incognitoActive,
    vpnStatus: buildActiveVpnInfo().status,
    warning: activeUrl.startsWith('http://') ? 'http' : activeTab?.warning ?? null,
    panelOpen: mediaPanelOpen,
    webBarFocused: webBarGamepadFocused,
    sleepTimerEndsAt,
    activeDomain,
    activeFilter,
    multiView: {
      layout: multiViewLayout,
      panelOpen: multiViewPanelOpen,
      backgroundColor: store.getSettings().multiViewBgColor,
      gap: store.getSettings().multiViewGap,
      overlayCorner: store.getSettings().multiViewOverlayCorner,
      overlaySize: store.getSettings().multiViewOverlaySize,
      slots: lastMultiViewRects,
    },
    blockedRequestsCount,
    shieldEnabled: store.getSettings().blockTrackers,
    googleLoginBlocked: Boolean(
      activeTab?.googleLoginBlocked && !googleLoginBannerDismissed,
    ),
    activeYtChannel: (() => {
      if (!activeTab?.activeYtChannel || incognitoActive || !activeProfileId) {
        return null;
      }
      const chState = getActiveChannelsState();
      const isFollowed = chState.channels.some(
        (c) => c.channelId === activeTab.activeYtChannel?.channelId,
      );
      return {
        channelId: activeTab.activeYtChannel.channelId,
        title: activeTab.activeYtChannel.title,
        isFollowed,
      };
    })(),
    activeYtVideo: (() => {
      if (!activeTab?.activeYtVideo || incognitoActive || !activeProfileId) {
        return null;
      }
      const chState = getActiveChannelsState();
      const isWatchLater = chState.watchLater.some(
        (v) => v.videoId === activeTab.activeYtVideo?.videoId,
      );
      return {
        videoId: activeTab.activeYtVideo.videoId,
        channelId: activeTab.activeYtVideo.channelId,
        channelTitle: activeTab.activeYtVideo.channelTitle,
        title: activeTab.activeYtVideo.title,
        isWatchLater,
      };
    })(),
    showYtTipBanner: isYtTipBannerVisible(activeTab),
  };
}

function emitAppState(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app:state-changed', buildAppState());
  }
}

type SafeIconMime = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/x-icon';

function detectSafeImageMime(buf: Buffer): SafeIconMime | null {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (
    buf.length >= 4 &&
    buf[0] === 0x00 &&
    buf[1] === 0x00 &&
    buf[2] === 0x01 &&
    buf[3] === 0x00
  ) {
    return 'image/x-icon';
  }
  return null;
}

function scoreFaviconUrl(url: string): number {
  if (/\.svg(\?|$)/i.test(url)) return -1;
  if (/\.png(\?|$)/i.test(url)) {
    const hasNiceSize = /(192|180|144|128|96|64)/.test(url);
    return hasNiceSize ? 100 : 80;
  }
  if (/\.(jpe?g)(\?|$)/i.test(url)) return 60;
  if (/\.webp(\?|$)/i.test(url)) return 50;
  if (/\.ico(\?|$)/i.test(url)) return 30;
  return 20;
}

async function cacheFaviconForShortcut(
  contentSession: Electron.Session,
  profileId: string,
  shortcutId: string,
  favicons: string[],
): Promise<void> {
  const candidates = favicons
    .filter((u) => (u.startsWith('https://') || u.startsWith('http://')) && scoreFaviconUrl(u) >= 0)
    .sort((a, b) => scoreFaviconUrl(b) - scoreFaviconUrl(a))
    .slice(0, 6);

  for (const url of candidates) {
    try {
      const res = await contentSession.fetch(url, {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length === 0 || buffer.length > 256 * 1024) continue;
      const mime = detectSafeImageMime(buffer);
      if (!mime) continue;

      let dataUrl: string | null = null;
      const img = nativeImage.createFromBuffer(buffer);
      if (!img.isEmpty()) {
        const size = img.getSize();
        const finalImg =
          size.width > 64 || size.height > 64
            ? img.resize({ width: 64, height: 64 })
            : img;
        const candidateUrl = finalImg.toDataURL();
        if (candidateUrl.startsWith('data:image/png;base64,') && candidateUrl.length <= 90_000) {
          dataUrl = candidateUrl;
        }
      } else if (buffer.length <= 64 * 1024) {
        const rawDataUrl = `data:${mime};base64,${buffer.toString('base64')}`;
        if (rawDataUrl.length <= 90_000) {
          dataUrl = rawDataUrl;
        }
      }

      if (dataUrl && store.updateShortcutIcon(profileId, shortcutId, dataUrl)) {
        emitAppState();
        return;
      }
      if (dataUrl) {
        // Icon already saved and identical
        return;
      }
    } catch {
      // Try next candidate
    }
  }
}

function emitWebState(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('web:state-changed', getWebState());
  }
}

function emitBlockedKids(url: string): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('web:blocked-kids', {
      url,
      domain: extractDomain(url) ?? url,
    });
  }
}

function syncMultiViewSlots(): void {
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const id of multiViewSlotTabIds) {
    if (tabs.has(id) && !seen.has(id)) {
      seen.add(id);
      valid.push(id);
    }
  }
  if (tabs.size <= 1) {
    multiViewLayout = 'single';
    multiViewSlotTabIds = activeTabId && tabs.has(activeTabId) ? [activeTabId] : [];
    return;
  }
  if (valid.length === 0 && activeTabId && tabs.has(activeTabId)) {
    valid.push(activeTabId);
    seen.add(activeTabId);
  }
  const needed = getSlotCountForLayout(multiViewLayout, tabs.size);
  for (const id of tabOrder) {
    if (valid.length >= needed) break;
    if (tabs.has(id) && !seen.has(id)) {
      seen.add(id);
      valid.push(id);
    }
  }
  multiViewSlotTabIds = valid;
}

function syncWindowFullScreenable(): void {
  if (!mainWindow || mainWindow.isDestroyed() || windowFullscreenTransition) return;
  const lockWindowFs = pipMode || (webVisible && multiViewLayout !== 'single');
  mainWindow.setFullScreenable(!lockWindowFs);
}

function updateWebViewBounds(): void {
  if (!mainWindow) return;
  syncMultiViewSlots();
  syncWindowFullScreenable();
  const [width, height] = mainWindow.getContentSize();
  const isFs = mainWindow.isFullScreen();
  const topOffset = getTopOffsetForWindow(isFs);
  const rightOffset =
    !pipMode && (mediaPanelOpen || multiViewPanelOpen) ? MEDIA_PANEL_WIDTH : 0;
  const availW = Math.max(0, width - rightOffset);
  const availH = Math.max(0, height - topOffset);

  if (!webVisible) {
    lastMultiViewRects = [];
    for (const tab of tabs.values()) {
      if (!getLiveWebContents(tab)) continue;
      tab.view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
    }
    syncOverlayBorders();
    syncHomeMediaTimer();
    return;
  }

  if (pipMode || multiViewLayout === 'single') {
    lastMultiViewRects = [];
    for (const [id, tab] of tabs.entries()) {
      if (!getLiveWebContents(tab)) continue;
      if (id === activeTabId) {
        tab.view.setBounds({ x: 0, y: topOffset, width: availW, height: availH });
      } else {
        tab.view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
      }
    }
    syncOverlayBorders();
    syncHomeMediaTimer();
    return;
  }

  const slotCount = getSlotCountForLayout(multiViewLayout, tabs.size);
  const assigned: Array<string | null> = Array.from(
    { length: slotCount },
    (_, i) => multiViewSlotTabIds[i] ?? null,
  );
  const mvSettings = store.getSettings();
  const gap = mvSettings.multiViewGap;
  const rects = computeMultiViewRects(
    multiViewLayout,
    0,
    topOffset,
    availW,
    availH,
    gap,
    assigned,
    {
      corner: mvSettings.multiViewOverlayCorner,
      size: mvSettings.multiViewOverlaySize,
    },
  );
  lastMultiViewRects = rects;
  const placed = new Map<string, MultiViewSlotRect>();
  for (const r of rects) {
    if (r.tabId) placed.set(r.tabId, r);
  }
  for (const [id, tab] of tabs.entries()) {
    if (!getLiveWebContents(tab)) continue;
    const rect = placed.get(id);
    if (rect) {
      tab.view.setBounds({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      });
    } else {
      tab.view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
    }
  }
  if (isOverlayMultiViewLayout(multiViewLayout)) {
    for (const r of rects) {
      if (!r.isOverlay || !r.tabId) continue;
      const overlayTab = tabs.get(r.tabId);
      if (overlayTab && getLiveWebContents(overlayTab)) {
        mainWindow.contentView.addChildView(overlayTab.view);
      }
    }
    wakeOverlayFocus();
  } else {
    syncOverlayBorders();
  }
  syncHomeMediaTimer();
}

function destroyTab(tabId: string): void {
  const tab = tabs.get(tabId);
  if (!tab) return;
  tab.pendingResumePos = undefined;
  if (mainWindow) {
    try {
      mainWindow.contentView.removeChildView(tab.view);
    } catch {
      // Already detached
    }
  }
  const wc = getLiveWebContents(tab);
  if (wc) {
    wc.close();
  }
  tabs.delete(tabId);
  tabCursorPos.delete(tabId);
  tabOrder = tabOrder.filter((id) => id !== tabId);
  multiViewSlotTabIds = multiViewSlotTabIds.filter((id) => id !== tabId);
  if (activeTabId === tabId) {
    activeTabId = tabOrder.length > 0 ? tabOrder[tabOrder.length - 1] : null;
  }
  if (tabOrder.length === 0) {
    if (pipMode && !liveTvActive && !localPlayerActive) {
      setPipMode(false);
    }
    webVisible = false;
    webBarVisible = true;
    multiViewLayout = 'single';
    stopProgressTimer();
  } else if (multiViewLayout === 'pip-overlay-2' && tabs.size < 3) {
    multiViewLayout = tabs.size >= 2 ? 'pip-overlay' : 'single';
  } else if (multiViewLayout !== 'single' && tabs.size < 2) {
    multiViewLayout = 'single';
  }
  updatePowerSaveBlocker();
}

function destroyAllTabs(): void {
  if (pipMode || returnToPipAfterFullscreen) {
    setPipMode(false);
  }
  stopHomeMediaTimer();
  stopProgressTimer();
  for (const id of [...tabOrder]) {
    destroyTab(id);
  }
  activeTabId = null;
  webVisible = false;
  webBarVisible = true;
  mediaPanelOpen = false;
  webBarGamepadFocused = false;
  webBarRevealedForGamepad = false;
  multiViewLayout = 'single';
  multiViewPanelOpen = false;
  multiViewSlotTabIds = [];
  lastMultiViewRects = [];
  stopPowerSaveBlocker();
  syncWindowFullScreenable();
}

function applyPipWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed() || !pipMode) return;
  mainWindow.setFullScreenable(false);
  mainWindow.setMinimumSize(PIP_MIN_WIDTH, PIP_MIN_HEIGHT);
  const targetW = lastPipBounds?.width ?? PIP_DEFAULT_WIDTH;
  const targetH = lastPipBounds?.height ?? PIP_DEFAULT_HEIGHT;
  mainWindow.setSize(targetW, targetH);
  if (lastPipBounds && process.env.XDG_SESSION_TYPE !== 'wayland') {
    mainWindow.setPosition(lastPipBounds.x, lastPipBounds.y);
  }
  mainWindow.setAlwaysOnTop(true, 'floating');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setTitle('TPP Genetta · PiP');
  updateWebViewBounds();
  emitWebState();
}

function setPipMode(next: boolean): boolean {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  if (next === pipMode) return pipMode;

  if (next) {
    if (isGamingMode()) return false;
    const standalonePlayer = liveTvActive || localPlayerActive;
    if ((!webVisible || !activeTabId) && !standalonePlayer) return false;
    if (!standalonePlayer && multiViewLayout !== 'single') return false;
    void ensureKWinPipHelper();
    if (mainWindow.isFullScreen()) {
      mainWindow.setFullScreen(false);
    }
    if (!normalBoundsBeforePip) {
      wasMaximizedBeforePip = mainWindow.isMaximized();
      normalBoundsBeforePip = mainWindow.getNormalBounds();
    }
    mediaPanelOpen = false;
    multiViewPanelOpen = false;
    webBarGamepadFocused = false;
    pipMode = true;
    webBarVisible = true;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      const timer = setTimeout(applyPipWindow, 100);
      timer.unref();
    } else {
      applyPipWindow();
    }
    return true;
  }

  if (pipMode) {
    lastPipBounds = mainWindow.getBounds();
  }
  pipMode = false;
  returnToPipAfterFullscreen = false;
  mainWindow.setAlwaysOnTop(false);
  mainWindow.setVisibleOnAllWorkspaces(false);
  mainWindow.setFullScreenable(true);
  mainWindow.setMinimumSize(960, 600);
  mainWindow.setTitle('TPP Genetta');
  const restoreBounds = normalBoundsBeforePip;
  const restoreMax = wasMaximizedBeforePip;
  normalBoundsBeforePip = null;
  wasMaximizedBeforePip = false;
  if (restoreBounds) {
    mainWindow.setSize(restoreBounds.width, restoreBounds.height);
    if (process.env.XDG_SESSION_TYPE !== 'wayland') {
      mainWindow.setPosition(restoreBounds.x, restoreBounds.y);
    }
  }
  if (restoreMax) {
    const timer = setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed() && !pipMode) {
        mainWindow.maximize();
      }
    }, 80);
    timer.unref();
  }
  webBarVisible = !mainWindow.isFullScreen();
  updateWebViewBounds();
  emitWebState();
  return false;
}

function returnToHome(): void {
  if (activeTabId) {
    const tab = tabs.get(activeTabId);
    if (tab) void saveTabProgress(tab);
  }
  if (pipMode || returnToPipAfterFullscreen) {
    setPipMode(false);
  }
  if (mainWindow?.isFullScreen()) {
    mainWindow.setFullScreen(false);
  }
  mediaPanelOpen = false;
  multiViewPanelOpen = false;
  webBarGamepadFocused = false;
  webBarRevealedForGamepad = false;
  webVisible = false;
  webBarVisible = true;
  updateWebViewBounds();
  emitWebState();
  mainWindow?.webContents.focus();
}

function setFullscreenMode(next: boolean): void {
  if (!mainWindow) return;
  windowFullscreenTransition = true;
  if (next && pipMode) {
    lastPipBounds = mainWindow.getBounds();
    returnToPipAfterFullscreen = true;
    pipMode = false;
    mainWindow.setAlwaysOnTop(false);
    mainWindow.setVisibleOnAllWorkspaces(false);
    mainWindow.setTitle('TPP Genetta · Fullscreen');
  }
  mainWindow.setFullScreenable(true);
  mainWindow.setFullScreen(next);
  webBarVisible = !next;
  webBarRevealedForGamepad = false;
  updateWebViewBounds();
  emitWebState();
  const timer = setTimeout(() => {
    windowFullscreenTransition = false;
    syncWindowFullScreenable();
  }, 150);
  timer.unref();
}

const PURE_MODIFIER_KEYS = new Set([
  'Control',
  'Alt',
  'Shift',
  'Meta',
  'AltGraph',
  'OS',
]);

function formatInputShortcut(input: Electron.Input): string | null {
  if (!input.key || PURE_MODIFIER_KEYS.has(input.key)) return null;
  const mods: string[] = [];
  if (input.control) mods.push('Control');
  if (input.alt) mods.push('Alt');
  if (input.shift) mods.push('Shift');
  if (input.meta) mods.push('Meta');
  let key = input.key;
  if (key === ' ') key = 'Space';
  else if (key.length === 1 && key >= 'a' && key <= 'z') key = key.toUpperCase();
  return [...mods, key].join('+');
}

function handleGlobalShortcutInput(
  event: Electron.Event,
  input: Electron.Input,
): void {
  if (input.type !== 'keyDown' || keyboardCaptureMode) return;

  if (input.key === 'Escape') {
    if (webVisible && multiViewPanelOpen) {
      event.preventDefault();
      multiViewPanelOpen = false;
      updateWebViewBounds();
      emitWebState();
      return;
    }
    if (webVisible && mediaPanelOpen) {
      event.preventDefault();
      mediaPanelOpen = false;
      updateWebViewBounds();
      emitWebState();
      return;
    }
    if (mainWindow?.isFullScreen()) {
      event.preventDefault();
      setFullscreenMode(false);
      return;
    }
    if (webVisible && !webBarVisible) {
      event.preventDefault();
      webBarVisible = true;
      updateWebViewBounds();
      emitWebState();
    }
    return;
  }

  const combo = formatInputShortcut(input);
  if (!combo) return;

  const shortcuts = store.getSettings().shortcuts;

  if (combo === shortcuts.fullscreen) {
    if (!mainWindow) return;
    event.preventDefault();
    setFullscreenMode(!mainWindow.isFullScreen());
    return;
  }

  if (combo === shortcuts.settings && !webVisible) {
    event.preventDefault();
    mainWindow?.webContents.send('app:toggle-settings');
    return;
  }

  if (
    combo === shortcuts.togglePip &&
    (liveTvActive || localPlayerActive || (webVisible && activeTabId))
  ) {
    if (
      !pipMode &&
      (isGamingMode() || (!liveTvActive && !localPlayerActive && multiViewLayout !== 'single'))
    ) {
      return;
    }
    event.preventDefault();
    setPipMode(!pipMode);
    return;
  }

  if (!webVisible || !activeTabId) return;

  if (combo === shortcuts.togglePanel) {
    if (pipMode) return;
    event.preventDefault();
    mediaPanelOpen = !mediaPanelOpen;
    if (mediaPanelOpen) {
      multiViewPanelOpen = false;
      webBarGamepadFocused = false;
    }
    updateWebViewBounds();
    emitWebState();
    if (mediaPanelOpen) {
      mainWindow?.webContents.focus();
    }
    return;
  }

  if (combo === shortcuts.playPause) {
    event.preventDefault();
    const tab = tabs.get(activeTabId);
    if (tab && !tab.view.webContents.isDestroyed()) {
      const wc = tab.view.webContents;
      void controlMedia(wc, 'toggle-play').then((handled) => {
        if (!handled && !wc.isDestroyed()) {
          wc.sendInputEvent({ type: 'keyDown', keyCode: 'Space' });
          wc.sendInputEvent({ type: 'char', keyCode: ' ' });
          wc.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
        }
      });
    }
    return;
  }

  if (combo === shortcuts.home) {
    event.preventDefault();
    returnToHome();
    return;
  }

  if (combo === shortcuts.prevTab) {
    event.preventDefault();
    cycleTab(-1);
    return;
  }

  if (combo === shortcuts.nextTab) {
    event.preventDefault();
    cycleTab(1);
  }
}

function normalizeUrlForMatch(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    return `${u.origin}${u.pathname.replace(/\/+$/, '')}${u.search}`;
  } catch {
    return rawUrl;
  }
}

function isTrustedIpcSender(event: Electron.IpcMainInvokeEvent): boolean {
  return Boolean(
    mainWindow &&
      !mainWindow.isDestroyed() &&
      event.senderFrame === mainWindow.webContents.mainFrame,
  );
}

function assertTrustedIpcSender(event: Electron.IpcMainInvokeEvent): void {
  if (!isTrustedIpcSender(event)) {
    throw new Error('Untrusted IPC sender');
  }
}

async function clearProfileCacheOnly(profileId: string): Promise<void> {
  const partSession = session.fromPartition(`persist:profile-${profileId}`);
  try {
    await partSession.clearCache();
  } catch {
    // Continue cleanup
  }
  try {
    await partSession.clearCodeCaches({});
  } catch {
    // Ignore if unsupported
  }
}

async function clearProfilePartition(profileId: string, removeDir: boolean): Promise<void> {
  const partSession = session.fromPartition(`persist:profile-${profileId}`);
  try {
    await partSession.clearStorageData();
  } catch {
    // Continue clearing remaining data
  }
  try {
    await partSession.clearCache();
  } catch {
    // Continue clearing remaining data
  }
  try {
    await partSession.clearAuthCache();
  } catch {
    // Continue cleanup
  }
  if (removeDir && /^[a-zA-Z0-9-]+$/.test(profileId)) {
    const partDir = path.join(app.getPath('userData'), 'Partitions', `profile-${profileId}`);
    try {
      fs.rmSync(partDir, { recursive: true, force: true });
    } catch {
      // Directory may not exist or may still be closing
    }
  }
}

async function clearIncognitoSession(partitionName: string | null): Promise<void> {
  if (!partitionName) return;
  const incSession = session.fromPartition(partitionName);
  try {
    await incSession.clearStorageData();
  } catch {
    // Ignore cleanup errors
  }
  try {
    await incSession.clearCache();
  } catch {
    // Ignore cleanup errors
  }
  try {
    await incSession.clearAuthCache();
  } catch {
    // Ignore cleanup errors
  }
}

function enterIncognito(): void {
  snapshotActiveProfileSessionUrls();
  destroyAllTabs();
  m3uPlaying = false;
  liveTvActive = false;
  localPlayerPlaying = false;
  localPlayerActive = false;
  clearLocalMediaTokens();
  resetBlockedRequestsCount();
  vpnTransientError = undefined;
  void vpnManager?.stop(activeProfileId ? getProfileSession(activeProfileId) : undefined);
  incognitoFilters.clear();
  incognitoM3uState = { playlists: [], favoriteUrls: [] };
  incognitoPartition = `incognito-${crypto.randomUUID()}`;
  incognitoActive = true;
  emitAppState();
  emitWebState();
}

async function exitIncognito(): Promise<void> {
  destroyAllTabs();
  m3uPlaying = false;
  liveTvActive = false;
  localPlayerPlaying = false;
  localPlayerActive = false;
  clearLocalMediaTokens();
  resetBlockedRequestsCount();
  incognitoFilters.clear();
  incognitoM3uState = { playlists: [], favoriteUrls: [] };
  const part = incognitoPartition;
  incognitoPartition = null;
  incognitoActive = false;
  await clearIncognitoSession(part);
  if (activeProfileId) {
    await autoStartVpnIfEnabled(activeProfileId, activeProfilePin);
  }
  emitAppState();
  emitWebState();
}

function isActiveProfileKids(): boolean {
  if (incognitoActive || !activeProfileId) return false;
  return Boolean(store.getRawProfile(activeProfileId)?.isKids);
}

function getActiveM3uState(): M3uStatePayload {
  if (isActiveProfileKids()) {
    return { playlists: [], favoriteUrls: [] };
  }
  if (incognitoActive) {
    return {
      playlists: incognitoM3uState.playlists,
      favoriteUrls: incognitoM3uState.favoriteUrls,
    };
  }
  if (!activeProfileId) {
    return { playlists: [], favoriteUrls: [] };
  }
  return loadProfileM3uState(app.getPath('userData'), activeProfileId);
}

function saveActiveM3uState(state: M3uStatePayload): void {
  if (isActiveProfileKids()) return;
  if (incognitoActive) {
    incognitoM3uState = {
      playlists: state.playlists.slice(0, MAX_PLAYLISTS_PER_PROFILE),
      favoriteUrls: Array.from(new Set(state.favoriteUrls)),
    };
    return;
  }
  if (!activeProfileId) return;
  saveProfileM3uState(app.getPath('userData'), activeProfileId, state);
}

function getActiveContentSession(): Electron.Session | null {
  if (incognitoActive && incognitoPartition) {
    const incSession = session.fromPartition(incognitoPartition);
    const ua = buildHonestUserAgent(incSession.getUserAgent());
    honestUserAgent = ua;
    incSession.setUserAgent(ua, localeToAcceptLanguage(store.getSettings().locale));
    return incSession;
  }
  if (!activeProfileId) return null;
  const partSession = getProfileSession(activeProfileId);
  const ua = buildHonestUserAgent(partSession.getUserAgent());
  honestUserAgent = ua;
  const profileLocale =
    store.getRawProfile(activeProfileId)?.locale ?? store.getSettings().locale;
  partSession.setUserAgent(ua, localeToAcceptLanguage(profileLocale));
  return partSession;
}

async function fetchViaActiveSession(
  rawUrl: string,
  maxBytes: number,
  timeoutMs: number,
): Promise<{
  ok: boolean;
  status: number;
  url: string;
  bytes?: Uint8Array;
  error?: string;
}> {
  const checked = validateServiceUrl(rawUrl);
  if (!checked.ok || !checked.url) {
    return { ok: false, status: 0, url: rawUrl, error: 'invalid-url' };
  }
  const contentSession = getActiveContentSession();
  if (!contentSession) {
    return { ok: false, status: 0, url: checked.url, error: 'no-session' };
  }
  try {
    const res = await contentSession.fetch(checked.url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
    const finalUrl = res.url || checked.url;
    if (!validateServiceUrl(finalUrl).ok) {
      return { ok: false, status: res.status, url: finalUrl, error: 'invalid-redirect' };
    }
    const contentLengthHeader = res.headers.get('content-length');
    if (contentLengthHeader) {
      const expected = Number(contentLengthHeader);
      if (Number.isFinite(expected) && expected > maxBytes) {
        return { ok: false, status: res.status, url: finalUrl, error: 'too-large' };
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        url: finalUrl,
        error: res.statusText || `HTTP ${res.status}`,
      };
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength > maxBytes) {
      return { ok: false, status: res.status, url: finalUrl, error: 'too-large' };
    }
    return {
      ok: true,
      status: res.status,
      url: finalUrl,
      bytes: new Uint8Array(buf),
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      url: checked.url,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function createTabForProfile(
  profileId: string | null,
  url: string,
  isHttps: boolean,
  shortcutId?: string,
): ManagedTab {
  const isInc = incognitoActive && Boolean(incognitoPartition);
  const partition = isInc
    ? (incognitoPartition as string)
    : `persist:profile-${profileId}`;
  const contentSession = session.fromPartition(partition);
  const ua = buildHonestUserAgent(contentSession.getUserAgent());
  honestUserAgent = ua;
  const tabLocale: LocaleCode =
    !isInc && profileId
      ? (store.getRawProfile(profileId)?.locale ?? store.getSettings().locale)
      : store.getSettings().locale;
  contentSession.setUserAgent(ua, localeToAcceptLanguage(tabLocale));
  contentSession.setPermissionRequestHandler((_wc, permission, callback) => {
    if (permission === 'mediaKeySystem' || permission === 'fullscreen') {
      callback(true);
      return;
    }
    callback(false);
  });
  contentSession.setPermissionCheckHandler((_wc, permission) => {
    return permission === 'mediaKeySystem' || permission === 'fullscreen';
  });
  ensureTrackerFilter(contentSession);

  const view = new WebContentsView({
    webPreferences: {
      partition,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  const tabId = crypto.randomUUID();
  const profile = !isInc && profileId ? store.getRawProfile(profileId) : undefined;
  const shortcutName = shortcutId
    ? profile?.shortcuts.find((s) => s.id === shortcutId)?.name
    : undefined;

  const tab: ManagedTab = {
    id: tabId,
    shortcutId,
    fallbackTitle: shortcutName ?? extractDomain(url) ?? url,
    view,
    warning: isHttps ? null : 'http',
    hasPlayedMedia: false,
  };

  const wc = view.webContents;
  const profileHasVpn =
    !isInc && Boolean(profileId && store.getProfileVpnRecord(profileId).enabled);
  if (isInc || profileHasVpn) {
    wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
  }

  const checkAllowed = (targetUrl: string): boolean => {
    if (isInc || !profileId) return true;
    const currentProfile = store.getRawProfile(profileId);
    if (!currentProfile || !currentProfile.isKids) return true;
    return isHostAllowedForKids(targetUrl, currentProfile.allowedDomains);
  };

  wc.on('will-navigate', (event, targetUrl) => {
    if (targetUrl.startsWith('https://') || targetUrl.startsWith('http://')) {
      if (!checkAllowed(targetUrl)) {
        event.preventDefault();
        emitBlockedKids(targetUrl);
      }
      return;
    }
    event.preventDefault();
  });

  wc.setWindowOpenHandler(({ url: targetUrl, disposition }) => {
    if (targetUrl.startsWith('https://') || targetUrl.startsWith('http://')) {
      if (store?.getSettings().blockTrackers && isBlockedPopupUrl(targetUrl, wc.getURL())) {
        recordBlockedRequest();
        return { action: 'deny' };
      }
      if (!checkAllowed(targetUrl)) {
        emitBlockedKids(targetUrl);
        return { action: 'deny' };
      }
      if (
        tabs.size < getMaxTabs() &&
        (disposition === 'background-tab' ||
          disposition === 'foreground-tab' ||
          disposition === 'new-window')
      ) {
        const newTab = createTabForProfile(
          isInc ? null : profileId,
          targetUrl,
          targetUrl.startsWith('https://'),
          tab.shortcutId,
        );
        if (disposition !== 'background-tab') {
          activeTabId = newTab.id;
        }
        updateWebViewBounds();
        newTab.view.webContents.loadURL(targetUrl).catch(() => {});
        emitWebState();
        return { action: 'deny' };
      }
      wc.loadURL(targetUrl).catch(() => {});
    }
    return { action: 'deny' };
  });

  wc.on('did-navigate', () => {
    if (tab.id === activeTabId) {
      googleLoginBannerDismissed = false;
    }
    inspectTabContext(tab, false);
    applySavedFilterToTab(tab);
    scheduleSessionUrlsSnapshot();
    emitWebState();
  });
  wc.on('did-navigate-in-page', () => {
    inspectTabContext(tab, true);
    if (tab.isOnYouTube && !isInc) {
      installYouTubeActionHook(wc);
      for (const delay of [600, 1600, 3000]) {
        const timer = setTimeout(() => {
          if (!wc.isDestroyed()) inspectTabContext(tab, true);
        }, delay);
        timer.unref();
      }
    }
    emitWebState();
  });
  wc.on('console-message', (details) => {
    if (!tab.isOnYouTube || isInc) return;
    const rawMsg = typeof details.message === 'string' ? details.message : '';
    if (rawMsg === '__GENETTA_YT_ACTION__:subscribe') {
      void handleYouTubeInterceptedAction(tab, 'subscribe');
    } else if (rawMsg === '__GENETTA_YT_ACTION__:watch-later') {
      void handleYouTubeInterceptedAction(tab, 'watch-later');
    }
  });
  wc.on('did-start-loading', () => emitWebState());
  wc.on('did-stop-loading', () => emitWebState());
  wc.on('audio-state-changed', () => {
    if (!wc.isDestroyed() && wc.isCurrentlyAudible()) {
      tab.hasPlayedMedia = true;
    }
    updatePowerSaveBlocker();
    emitWebState();
  });
  wc.on('page-title-updated', () => {
    if (tab.isOnYouTube && !isInc) {
      inspectTabContext(tab, true);
    }
    emitWebState();
  });
  wc.on('page-favicon-updated', (_event, favicons) => {
    if (!isInc && profileId && tab.shortcutId && favicons.length > 0) {
      void cacheFaviconForShortcut(contentSession, profileId, tab.shortcutId, favicons);
    }
  });
  wc.on('did-finish-load', () => {
    inspectTabContext(tab, true);
    if (tab.isOnYouTube && !isInc) {
      installYouTubeActionHook(wc);
      for (const delay of [800, 2000]) {
        const timer = setTimeout(() => {
          if (!wc.isDestroyed()) inspectTabContext(tab, true);
        }, delay);
        timer.unref();
      }
    }
    applySavedFilterToTab(tab);
    scheduleResumeSeek(tab);
    if (webVisible && isOverlayMultiViewLayout(multiViewLayout)) {
      wakeOverlayFocus();
    }
    if (isInc || !profileId || !tab.shortcutId) return;
    const currentProfile = store.getRawProfile(profileId);
    const shortcut = currentProfile?.shortcuts.find((s) => s.id === tab.shortcutId);
    if (shortcut?.iconDataUrl) return;
    try {
      const origin = new URL(wc.getURL()).origin;
      if (origin.startsWith('https://') || origin.startsWith('http://')) {
        void cacheFaviconForShortcut(contentSession, profileId, tab.shortcutId, [
          `${origin}/favicon.ico`,
        ]);
      }
    } catch {
      // Ignore invalid URL
    }
  });
  wc.on('focus', () => {
    if (webBarGamepadFocused) {
      webBarGamepadFocused = false;
      if (webBarRevealedForGamepad && mainWindow?.isFullScreen()) {
        webBarVisible = false;
        webBarRevealedForGamepad = false;
        updateWebViewBounds();
      }
      emitWebState();
    }
    if (
      webVisible &&
      multiViewLayout !== 'single' &&
      activeTabId !== tab.id &&
      tabs.has(tab.id)
    ) {
      activeTabId = tab.id;
      emitWebState();
    }
    notifyWebActivity();
  });
  wc.on('input-event', (_event, inputEvent) => {
    if (
      inputEvent.type === 'mouseMove' ||
      inputEvent.type === 'mouseDown' ||
      inputEvent.type === 'keyDown' ||
      inputEvent.type === 'mouseWheel'
    ) {
      notifyWebActivity();
    }
  });
  wc.on('enter-html-full-screen', () => {
    if (pipMode || multiViewLayout !== 'single') {
      return;
    }
    webBarVisible = false;
    updateWebViewBounds();
    emitWebState();
  });
  wc.on('leave-html-full-screen', () => {
    if (pipMode || multiViewLayout !== 'single') {
      return;
    }
    webBarVisible = !mainWindow?.isFullScreen();
    updateWebViewBounds();
    emitWebState();
  });
  wc.on('before-input-event', handleGlobalShortcutInput);

  if (mainWindow) {
    mainWindow.contentView.addChildView(view);
  }
  tabs.set(tabId, tab);
  tabOrder.push(tabId);
  ensureProgressTimer();
  return tab;
}

function registerIpcHandlers(): void {
  registerProfilesIpc({
    assertTrustedIpcSender,
    getMainWindow: () => mainWindow,
    store,
    getVpnManager: () => vpnManager,
    getProfileSession,
    isIncognito: () => incognitoActive,
    enterIncognito,
    exitIncognito,
    getActiveProfileId: () => activeProfileId,
    setActiveProfileId: (profileId) => {
      activeProfileId = profileId;
    },
    getActiveProfilePin: () => activeProfilePin,
    setActiveProfilePin: (pin) => {
      activeProfilePin = pin;
    },
    applyAppTheme,
    applyGamepadSettings: (gamepadSettings) => {
      gamepad?.setSettings(gamepadSettings);
    },
    snapshotActiveProfileSessionUrls,
    destroyAllTabs,
    resetPlaybackAndShield: () => {
      m3uPlaying = false;
      liveTvActive = false;
      resetBlockedRequestsCount();
      updatePowerSaveBlocker();
    },
    resetAllMediaForDeletedProfile: () => {
      m3uPlaying = false;
      liveTvActive = false;
      localPlayerPlaying = false;
      localPlayerActive = false;
    },
    clearVpnTransientError: () => {
      vpnTransientError = undefined;
    },
    autoStartVpnIfEnabled,
    restoreProfileTabsInBackground,
    clearProfilePartition,
    clearProfileCacheOnly,
    getDirSizeBytes,
    buildHonestUserAgent,
    localeToAcceptLanguage,
    detectSafeImageMime,
    updatePowerSaveBlocker,
    buildAppState,
    emitAppState,
    emitWebState,
  });

  registerVpnIpc({
    assertTrustedIpcSender,
    getMainWindow: () => mainWindow,
    isIncognito: () => incognitoActive,
    getActiveProfileId: () => activeProfileId,
    getActiveProfilePin: () => activeProfilePin,
    getProfileSession,
    getVpnManager: () => vpnManager,
    clearVpnTransientError: () => {
      vpnTransientError = undefined;
    },
    applyWebRtcPolicyToOpenTabs,
    setProfileVpnRecord: (profileId, record) => {
      store.setProfileVpnRecord(profileId, record);
    },
    hasProfileVpnRecord: (profileId) =>
      Boolean(store.getProfileVpnRecord(profileId).record),
    setProfileVpnEnabled: (profileId, enabled) => {
      store.setProfileVpnEnabled(profileId, enabled);
    },
    startVpnForProfile,
    buildAppState,
    emitAppState,
    emitWebState,
  });


  const toWebTabHandle = (tab: ManagedTab) => ({
    id: tab.id,
    shortcutId: tab.shortcutId,
    warning: tab.warning,
    isPaused: () => {
      const wc = getLiveWebContents(tab);
      if (tab.mediaProgress) return tab.mediaProgress.paused;
      return wc ? !wc.isCurrentlyAudible() : true;
    },
    setPendingResumePos: (pos: number) => {
      tab.pendingResumePos = pos;
    },
    markPlayedMedia: () => {
      tab.hasPlayedMedia = true;
    },
    getWebContents: () => getLiveWebContents(tab),
    loadUrl: (url: string) => {
      tab.view.webContents.loadURL(url).catch(() => {});
    },
  });

  registerWebTabsIpc({
    assertTrustedIpcSender,
    getMainWindow: () => mainWindow,
    isIncognito: () => incognitoActive,
    getActiveProfileId: () => activeProfileId,
    getMaxTabs,
    getTabsCount: () => tabs.size,
    getTabOrder: () => tabOrder,
    getTab: (tabId) => {
      const tab = tabs.get(tabId);
      return tab ? toWebTabHandle(tab) : undefined;
    },
    getActiveTabId: () => activeTabId,
    setActiveTabId: (tabId) => {
      activeTabId = tabId;
    },
    getRawProfile: (profileId) => store.getRawProfile(profileId) ?? null,
    createTabHandle: (profileId, url, isHttps, shortcutId) =>
      toWebTabHandle(createTabForProfile(profileId, url, isHttps, shortcutId)),
    saveTabProgress: async (tabId) => {
      const tab = tabs.get(tabId);
      if (tab) await saveTabProgress(tab);
    },
    destroyTab,
    normalizeUrlForMatch,
    buildResumeUrl,
    scheduleResumeSeek: (tabId) => {
      const tab = tabs.get(tabId);
      if (tab) scheduleResumeSeek(tab);
    },
    scheduleSessionUrlsSnapshot,
    triggerOwnMprisPlayPause,
    pollHomeMediaProgress,
    returnToHome,
    emitBlockedKids,
    setWebVisible: (visible) => {
      webVisible = visible;
    },
    setWebBarVisible: (visible) => {
      webBarVisible = visible;
    },
    clearGoogleLoginBannerDismissed: () => {
      googleLoginBannerDismissed = false;
    },
    setFullscreenMode,
    setPipMode,
    setKeyboardCaptureMode: (enabled) => {
      keyboardCaptureMode = enabled;
    },
    setWebBarFocusState: (focused) => {
      const next = focused && webVisible;
      webBarGamepadFocused = next;
      if (next) {
        if (!pipMode && !webBarVisible) {
          webBarVisible = true;
          webBarRevealedForGamepad = true;
        }
        mediaPanelOpen = false;
        multiViewPanelOpen = false;
        updateWebViewBounds();
        mainWindow?.webContents.focus();
      } else {
        if (webBarRevealedForGamepad && mainWindow?.isFullScreen()) {
          webBarVisible = false;
          webBarRevealedForGamepad = false;
          updateWebViewBounds();
        }
        if (webVisible && !mediaPanelOpen && !multiViewPanelOpen && activeTabId) {
          const tab = tabs.get(activeTabId);
          if (tab && !tab.view.webContents.isDestroyed()) {
            tab.view.webContents.focus();
          }
        }
      }
      return webBarGamepadFocused;
    },
    setMediaPanelOpenState: (open) => {
      mediaPanelOpen = open && !pipMode;
      if (mediaPanelOpen) {
        multiViewPanelOpen = false;
        webBarGamepadFocused = false;
        mainWindow?.webContents.focus();
      } else if (webVisible && !multiViewPanelOpen && !webBarGamepadFocused && activeTabId) {
        const tab = tabs.get(activeTabId);
        if (tab && !tab.view.webContents.isDestroyed()) {
          tab.view.webContents.focus();
        }
      }
      return mediaPanelOpen;
    },
    updateWebViewBounds,
    updatePowerSaveBlocker,
    emitWebState,
  });

  registerSystemIpc({
    assertTrustedIpcSender,
    emitAppState,
    getWidevineStatus: () => widevineStatus,
    getVideoDecodeMode: () => store.getSettings().videoDecodeMode,
    getUpdater: () => updater,
    quitAppGracefully: async () => {
      if (activeTabId) {
        const tab = tabs.get(activeTabId);
        if (tab) {
          try {
            await saveTabProgress(tab);
          } catch {
            // Continue shutting down
          }
        }
      }
      clearSleepTimer();
      stopHomeMediaTimer();
      stopProgressTimer();
      snapshotActiveProfileSessionUrls();
      m3uPlaying = false;
      liveTvActive = false;
      stopPowerSaveBlocker();
      gamepad?.stop();
      gamepad = null;
      destroyAllTabs();
      activeProfilePin = null;
      try {
        await vpnManager?.stop();
      } catch {
        // Ignore cleanup errors
      }
      incognitoFilters.clear();
      void clearIncognitoSession(incognitoPartition);
      void cleanupKWinPipHelper();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.destroy();
      }
      app.quit();
      const forceTimer = setTimeout(() => app.exit(0), 600);
      forceTimer.unref();
    },
    prepareForUpdateInstall: () => {
      clearSleepTimer();
      gamepad?.stop();
      gamepad = null;
      destroyAllTabs();
    },
  });


  registerMultiViewIpc({
    assertTrustedIpcSender,
    maxSlots: MAX_MULTIVIEW_SLOTS,
    isIncognito: () => incognitoActive,
    getActiveProfileId: () => activeProfileId,
    isPipMode: () => pipMode,
    getTabsCount: () => tabs.size,
    hasTab: (tabId) => tabs.has(tabId),
    getTab: (tabId) => {
      const tab = tabs.get(tabId);
      if (!tab) return undefined;
      return {
        id: tab.id,
        fallbackTitle: tab.fallbackTitle,
        getWebContents: () => getLiveWebContents(tab),
        markPlayedMedia: () => {
          tab.hasPlayedMedia = true;
        },
        loadUrl: (url) => {
          tab.view.webContents.loadURL(url).catch(() => {});
        },
      };
    },
    getAllTabs: () =>
      Array.from(tabs.values()).map((tab) => ({
        id: tab.id,
        fallbackTitle: tab.fallbackTitle,
        getWebContents: () => getLiveWebContents(tab),
        markPlayedMedia: () => {
          tab.hasPlayedMedia = true;
        },
        loadUrl: (url) => {
          tab.view.webContents.loadURL(url).catch(() => {});
        },
      })),
    getActiveTabId: () => activeTabId,
    setActiveTabId: (tabId) => {
      activeTabId = tabId;
    },
    getLayout: () => multiViewLayout,
    setLayout: (layout) => {
      multiViewLayout = layout;
    },
    getSlotTabIds: () => multiViewSlotTabIds,
    setSlotTabIds: (ids) => {
      multiViewSlotTabIds = ids;
    },
    syncMultiViewSlots,
    setPanelOpenState: (open) => {
      multiViewPanelOpen = open;
      if (multiViewPanelOpen) {
        mediaPanelOpen = false;
        webBarGamepadFocused = false;
        mainWindow?.webContents.focus();
      } else if (webVisible && !mediaPanelOpen && !webBarGamepadFocused && activeTabId) {
        const tab = tabs.get(activeTabId);
        if (tab && !tab.view.webContents.isDestroyed()) {
          tab.view.webContents.focus();
        }
      }
      return multiViewPanelOpen;
    },
    updateWebViewBounds,
    updatePowerSaveBlocker,
    updateSettings: (patch) => {
      store.updateSettings(patch);
    },
    getSettings: () => store.getSettings(),
    saveMultiViewPreset: (profileId, input) =>
      store.saveMultiViewPreset(profileId, input),
    deleteMultiViewPreset: (profileId, presetId) =>
      store.deleteMultiViewPreset(profileId, presetId),
    getProfileForLaunch: (profileId) => store.getRawProfile(profileId) ?? null,
    saveActiveTabProgress: async () => {
      if (!activeTabId) return;
      const activeTab = tabs.get(activeTabId);
      if (!activeTab) return;
      try {
        await saveTabProgress(activeTab);
      } catch {
        // Proceed with launch
      }
    },
    destroyAllTabs,
    createTabAndGetHandle: (profileId, url) => {
      const shortcutId = findMatchingShortcutId(profileId, url);
      const tab = createTabForProfile(
        profileId,
        url,
        url.startsWith('https://'),
        shortcutId,
      );
      return {
        id: tab.id,
        fallbackTitle: tab.fallbackTitle,
        getWebContents: () => getLiveWebContents(tab),
        markPlayedMedia: () => {
          tab.hasPlayedMedia = true;
        },
        loadUrl: (nextUrl) => {
          tab.view.webContents.loadURL(nextUrl).catch(() => {});
        },
      };
    },
    activateMultiViewWorkspace: (layout, tabIds) => {
      multiViewLayout = layout;
      multiViewSlotTabIds = tabIds;
      activeTabId = tabIds[0] ?? null;
      webVisible = true;
      webBarVisible = true;
      mediaPanelOpen = false;
      multiViewPanelOpen = false;
    },
    scheduleSessionUrlsSnapshot,
    emitAppState,
    emitWebState,
  });

  registerMediaIpc({
    assertTrustedIpcSender,
    isIncognito: () => incognitoActive,
    getActiveProfileId: () => activeProfileId,
    getActiveDomain,
    getActiveFilter,
    getActiveWebContents: () => {
      const activeTab = activeTabId ? tabs.get(activeTabId) : undefined;
      return getLiveWebContents(activeTab);
    },
    getTargetWebContentsForFilterAll: () => {
      const targets =
        multiViewLayout !== 'single' && lastMultiViewRects.length > 0
          ? lastMultiViewRects
              .map((r) => (r.tabId ? tabs.get(r.tabId) : undefined))
              .filter((t) => Boolean(t))
          : Array.from(tabs.values());
      const out = [];
      for (const tab of targets) {
        if (!tab) continue;
        const wc = getLiveWebContents(tab);
        if (wc) out.push(wc);
      }
      return out;
    },
    getAllTabWebContents: () => {
      const out = [];
      for (const tab of tabs.values()) {
        const wc = getLiveWebContents(tab);
        if (wc) out.push(wc);
      }
      return out;
    },
    setIncognitoFilter: (domain, filter) => {
      incognitoFilters.set(domain, filter);
    },
    setServiceFilter: (profileId, domain, patch) =>
      store.setServiceFilter(profileId, domain, patch),
    clampImageFilter,
    enqueueFilterUpdate,
    getVideoDecodeMode: () => store.getSettings().videoDecodeMode,
    setSleepTimer,
    getGamepadInfo: () => gamepad?.getDetectedInfo() ?? null,
    setGamepadCapture: (enabled) => {
      gamepad?.setCaptureMode(enabled);
    },
    dismissGoogleNotice: () => {
      googleLoginBannerDismissed = true;
    },
    updateWebViewBounds,
    emitWebState,
  });

  registerChannelsIpc({
    assertTrustedIpcSender,
    getMainWindow: () => mainWindow,
    isIncognito: () => incognitoActive,
    getActiveProfileId: () => activeProfileId,
    getActiveContentSession: () => getActiveContentSession(),
    getActiveChannelsState,
    saveActiveChannelsState,
    emitChannelsState,
    emitWebState,
    emitAppState,
    updateWebViewBounds,
    dismissYtTip: () => {
      store.updateSettings({ ytTipDismissed: true });
    },
    getActiveYtChannel: () =>
      (activeTabId ? tabs.get(activeTabId)?.activeYtChannel : null) ?? null,
    getActiveYtVideo: () =>
      (activeTabId ? tabs.get(activeTabId)?.activeYtVideo : null) ?? null,
    sanitizeIncomingFeedVideo,
    openYouTubeWatchUrl: (profileId, watchUrl) => {
      const tab = activeTabId ? tabs.get(activeTabId) : undefined;
      if (tab && !tab.view.webContents.isDestroyed()) {
        webVisible = true;
        webBarVisible = true;
        tab.view.webContents.loadURL(watchUrl).catch(() => {});
      } else {
        const newTab = createTabForProfile(profileId, watchUrl, true, 'youtube');
        activeTabId = newTab.id;
        webVisible = true;
        webBarVisible = true;
        newTab.view.webContents.loadURL(watchUrl).catch(() => {});
      }
      updateWebViewBounds();
      emitWebState();
    },
    qrCompanion,
  });

  registerM3uIpc({
    assertTrustedIpcSender,
    getMainWindow: () => mainWindow,
    isIncognito: () => incognitoActive,
    getActiveProfileId: () => activeProfileId,
    isActiveProfileKids,
    getActiveM3uState,
    saveActiveM3uState,
    fetchViaActiveSession,
    getIncognitoFilter: (key) => incognitoFilters.get(key),
    setIncognitoFilter: (key, filter) => {
      incognitoFilters.set(key, filter);
    },
    getServiceFilter: (profileId, key) => store.getServiceFilter(profileId, key),
    setServiceFilter: (profileId, key, patch) =>
      store.setServiceFilter(profileId, key, patch),
    clampImageFilter,
    setM3uPlaying: (playing) => {
      m3uPlaying = playing;
    },
    setLiveTvActive: (active) => {
      liveTvActive = active;
    },
    isLiveTvActive: () => liveTvActive,
    isLocalPlayerActive: () => localPlayerActive,
    isPipOrReturning: () => pipMode || returnToPipAfterFullscreen,
    isWebVisible: () => webVisible,
    setPipMode,
    updatePowerSaveBlocker,
  });

  registerLocalMediaIpc({
    assertTrustedIpcSender,
    getMainWindow: () => mainWindow,
    isIncognito: () => incognitoActive,
    getActiveProfileId: () => activeProfileId,
    getIncognitoFilter: (key) => incognitoFilters.get(key),
    setIncognitoFilter: (key, filter) => {
      incognitoFilters.set(key, filter);
    },
    getServiceFilter: (profileId, key) => store.getServiceFilter(profileId, key),
    setServiceFilter: (profileId, key, patch) =>
      store.setServiceFilter(profileId, key, patch),
    clampImageFilter,
    getOpenSubtitlesApiKey: () => store.getSettings().openSubtitlesApiKey,
    setLocalPlayerPlaying: (playing) => {
      localPlayerPlaying = playing;
    },
    setLocalPlayerActive: (active) => {
      localPlayerActive = active;
    },
    isLocalPlayerActive: () => localPlayerActive,
    isLiveTvActive: () => liveTvActive,
    isPipOrReturning: () => pipMode || returnToPipAfterFullscreen,
    isWebVisible: () => webVisible,
    setPipMode,
    updatePowerSaveBlocker,
  });
}

async function createMainWindow(): Promise<void> {
  const savedBounds = isHeadlessCaptureMode() ? null : store.getWindowBounds();
  mainWindow = new BrowserWindow({
    width: savedBounds?.width ?? 1280,
    height: savedBounds?.height ?? 800,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: store.getSettings().theme === 'light' ? '#F2F0F4' : '#10131A',
    title: 'TPP Genetta',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  if (savedBounds?.maximized) {
    mainWindow.maximize();
  }

  mainWindow.on('resize', () => {
    updateWebViewBounds();
    scheduleSaveWindowBounds();
  });
  mainWindow.on('maximize', scheduleSaveWindowBounds);
  mainWindow.on('unmaximize', scheduleSaveWindowBounds);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  mainWindow.on('enter-full-screen', () => {
    webBarVisible = false;
    updateWebViewBounds();
    emitWebState();
  });
  mainWindow.on('leave-full-screen', () => {
    if (returnToPipAfterFullscreen) {
      returnToPipAfterFullscreen = false;
      const timer = setTimeout(() => {
        if (
          mainWindow &&
          !mainWindow.isDestroyed() &&
          ((webVisible && activeTabId) || liveTvActive || localPlayerActive)
        ) {
          setPipMode(true);
        }
      }, 90);
      timer.unref();
      return;
    }
    mainWindow?.setTitle('TPP Genetta');
    webBarVisible = true;
    updateWebViewBounds();
    emitWebState();
  });
  mainWindow.webContents.on('before-input-event', handleGlobalShortcutInput);
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const devServerUrl = process.env.VITE_DEV_SERVER_URL;
    if (devServerUrl) {
      try {
        if (new URL(targetUrl).origin === new URL(devServerUrl).origin) {
          return;
        }
      } catch {
        // Fall through to preventDefault
      }
    }
    event.preventDefault();
  });

  registerIpcHandlers();

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    await mainWindow.loadURL(devUrl);
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }
}

app.on('certificate-error', (event, _wc, _url, _error, _cert, callback) => {
  event.preventDefault();
  callback(false);
});

app.on('web-contents-created', (_event, contents) => {
  contents.on('will-attach-webview', (e) => {
    e.preventDefault();
  });
});

app.whenReady().then(async () => {
  protocol.handle('genetta-media', (req) => handleLocalMediaRequest(req));
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => {
    callback(false);
  });
  session.defaultSession.setPermissionCheckHandler(() => false);

  const systemLangCandidates = [
    ...(typeof app.getPreferredSystemLanguages === 'function'
      ? app.getPreferredSystemLanguages()
      : []),
    typeof app.getLocale === 'function' ? app.getLocale() : '',
    process.env.LC_ALL ?? '',
    process.env.LC_MESSAGES ?? '',
    process.env.LANG ?? '',
  ];
  const detectedLocale = detectSystemLocale(systemLangCandidates);
  store = new GenettaStore(app.getPath('userData'), detectedLocale);
  applyAppTheme(store.getSettings().theme);
  honestUserAgent = buildHonestUserAgent(session.defaultSession.getUserAgent());
  await initWidevine();

  const profiles = store.getProfileSummaries();
  const autoLoginId = store.getSettings().autoLoginProfileId;
  if (autoLoginId && profiles.some((p) => p.id === autoLoginId && !p.hasPin)) {
    activeProfileId = autoLoginId;
  } else if (profiles.length === 1 && !profiles[0].hasPin) {
    activeProfileId = profiles[0].id;
  }

  if (process.env.GENETTA_SMOKE === '1') {
    const report = {
      smoke: true,
      versions: {
        app: app.getVersion(),
        electron: process.versions.electron,
        chrome: process.versions.chrome,
        node: process.versions.node,
      },
      videoDecodeMode,
      userAgent: honestUserAgent,
      widevineStatus,
      gpuFeatureStatus: app.getGPUFeatureStatus(),
      isSteamOS: isSteamOS(),
      isGamingMode: isGamingMode(),
    };
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    app.exit(0);
    return;
  }

  vpnManager = new VpnManager(app.getAppPath(), () => {
    emitAppState();
    emitWebState();
  });

  updater = new GenettaUpdater((updateState) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('updater:state-changed', updateState);
    }
  });

  await createMainWindow();

  const captureDir = process.env.GENETTA_CAPTURE_SCREENSHOTS;
  const recordSuiteDir = process.env.GENETTA_RECORD_SUITE;
  const recordDir = process.env.GENETTA_RECORD_DEMO;
  if (recordSuiteDir && mainWindow) {
    const win = mainWindow;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const demoUrl = process.env.GENETTA_DEMO_URL || '';
    const demoMkv = process.env.GENETTA_DEMO_MKV || '';
    const demoM3u = process.env.GENETTA_DEMO_M3U || '';
    const origShowOpenDialog = dialog.showOpenDialog.bind(dialog);
    if (demoMkv) {
      dialog.showOpenDialog = (async () => ({
        canceled: false,
        filePaths: [demoMkv],
      })) as typeof dialog.showOpenDialog;
    }

    const shotsDir = path.join(recordSuiteDir, 'screenshots');
    fs.mkdirSync(shotsDir, { recursive: true });

    let activeClipDir = path.join(recordSuiteDir, 'home');
    let frameIdx = 0;
    let recording = false;
    let recordLoop: Promise<void> | null = null;

    const captureComposite = async (targetPng: string, targetJson?: string) => {
      if (win.isDestroyed()) return;
      const mainImg = await win.webContents.capturePage();
      fs.writeFileSync(targetPng, mainImg.toPNG());
      if (!webVisible || !targetJson) return;
      const overlays: Array<{
        file: string;
        x: number;
        y: number;
        width: number;
        height: number;
      }> = [];
      const slotItems =
        multiViewLayout === 'single'
          ? activeTabId && tabs.has(activeTabId)
            ? [{ tab: tabs.get(activeTabId)!, rect: tabs.get(activeTabId)!.view.getBounds() }]
            : []
          : lastMultiViewRects
              .filter((r) => r.tabId && tabs.has(r.tabId))
              .map((r) => ({ tab: tabs.get(r.tabId!)!, rect: tabs.get(r.tabId!)!.view.getBounds() }));

      const baseName = path.basename(targetPng, '.png');
      const dirName = path.dirname(targetPng);
      for (let i = 0; i < slotItems.length; i++) {
        const { tab, rect } = slotItems[i];
        const wc = getLiveWebContents(tab);
        if (!wc || rect.width <= 0 || rect.height <= 0) continue;
        try {
          const img = await wc.capturePage();
          const slotFile = `${baseName}-slot${i}.png`;
          fs.writeFileSync(path.join(dirName, slotFile), img.toPNG());
          overlays.push({
            file: slotFile,
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
          });
        } catch {
          // Ignore transient capture errors during layout switch
        }
      }
      if (overlays.length > 0) {
        fs.writeFileSync(targetJson, JSON.stringify(overlays));
      }
    };

    const startClip = (name: string) => {
      activeClipDir = path.join(recordSuiteDir, name);
      fs.mkdirSync(activeClipDir, { recursive: true });
      frameIdx = 0;
      recording = true;
      recordLoop = (async () => {
        while (recording) {
          const t0 = Date.now();
          const base = `frame-${String(frameIdx++).padStart(4, '0')}`;
          await captureComposite(
            path.join(activeClipDir, `${base}.png`),
            path.join(activeClipDir, `${base}.json`),
          );
          const wait = Math.max(0, 75 - (Date.now() - t0));
          if (wait > 0) await sleep(wait);
        }
      })();
    };

    const stopClip = async () => {
      recording = false;
      if (recordLoop) {
        await recordLoop;
        recordLoop = null;
      }
    };

    const saveShot = async (filename: string) => {
      const p = path.join(shotsDir, filename);
      await captureComposite(p, path.join(shotsDir, filename.replace(/\.png$/, '.json')));
    };

    const setTheme = async (theme: ThemeMode) => {
      store.updateSettings({ theme });
      applyAppTheme(theme);
      emitAppState();
      await sleep(350);
    };

    const setHomeLayout = async (layout: 'list' | 'grid') => {
      store.updateSettings({ homeLayout: layout });
      emitAppState();
      await sleep(350);
    };

    const openDemoTab = (url: string, title: string) => {
      const pid = activeProfileId;
      if (!pid) return null;
      const tab = createTabForProfile(pid, url, false, undefined);
      tab.fallbackTitle = title;
      tab.view.webContents.loadURL(url).catch(() => {});
      return tab;
    };

    try {
      await sleep(1000);
      store.updateSettings({ theme: 'dark', homeLayout: 'list', showClock: true });
      emitAppState();
      await sleep(450);

      // --- CLIP 1: HOME, THEMES, PROFILE MENU, SETTINGS & CONTROLS ---
      startClip('home');
      await sleep(700);
      await saveShot('home-dark.png');
      await setHomeLayout('grid');
      await sleep(800);
      await setTheme('oled');
      await sleep(650);
      await saveShot('home-oled.png');
      await setTheme('light');
      await sleep(650);
      await saveShot('home-light.png');
      await setTheme('dark');
      await setHomeLayout('list');
      await sleep(450);

      // Open profile dropdown briefly
      await win.webContents.executeJavaScript(
        `document.querySelector('.home-profile-trigger')?.click();`,
      );
      await sleep(750);
      await win.webContents.executeJavaScript(
        `document.querySelector('.home-profile-trigger')?.click();`,
      );
      await sleep(300);

      // Open Settings -> General -> Controls
      await win.webContents.executeJavaScript(
        `document.querySelector('[data-tour="settings"]')?.click();`,
      );
      await sleep(650);
      await saveShot('settings-general.png');
      await win.webContents.executeJavaScript(
        `document.querySelectorAll('.modal-panel .tab-switch')[1]?.click();`,
      );
      await sleep(550);
      for (const button of ['a', 'y', 'r3', 'lb', 'rb']) {
        win.webContents.send('gamepad:logical-button', {
          button,
          info: { connected: true, style: 'steamdeck', name: 'Steam Deck' },
        });
        await sleep(240);
      }
      await saveShot('controls.png');
      await sleep(350);
      await win.webContents.executeJavaScript(
        `document.querySelector('.modal-panel .modal-header button')?.click();`,
      );
      await sleep(400);
      await stopClip();

      // --- CLIP 2: MULTI-VIEW (2-3 LIVE SCREENS + PIP OVERLAY) ---
      if (demoUrl) {
        const t1 = openDemoTab(`${demoUrl}/watch/cinema.html`, 'Cinema 21:9');
        const t2 = openDemoTab(`${demoUrl}/watch/sports.html`, 'Live Sports');
        const t3 = openDemoTab(`${demoUrl}/watch/studio.html`, 'Studio Feed');
        if (t1 && t2 && t3) {
          activeTabId = t1.id;
          webVisible = true;
          webBarVisible = true;
          multiViewLayout = 'split-h';
          multiViewPanelOpen = true;
          multiViewSlotTabIds = [t1.id, t2.id, t3.id];
          store.updateSettings({ multiViewBgColor: '#0E121B', multiViewGap: 6 });
          updateWebViewBounds();
          emitWebState();
          await sleep(1400);

          startClip('multiview');
          await sleep(1200);
          multiViewLayout = 'split-h-70-30';
          updateWebViewBounds();
          emitWebState();
          await sleep(1200);
          multiViewLayout = 'focus-side';
          updateWebViewBounds();
          emitWebState();
          await sleep(1200);
          multiViewLayout = 'pip-overlay';
          updateWebViewBounds();
          emitWebState();
          await sleep(1100);
          await saveShot('multiview.png');
          await sleep(500);
          await stopClip();

          multiViewPanelOpen = false;
          multiViewLayout = 'single';
          // Close extra tabs, keep t1 for Clip 3
          destroyTab(t2.id);
          destroyTab(t3.id);

          // --- CLIP 3: GPU FILTERS & ZOOM 21:9 ---
          activeTabId = t1.id;
          mediaPanelOpen = true;
          webVisible = true;
          webBarVisible = true;
          updateWebViewBounds();
          emitWebState();
          await sleep(700);
          const wc = getLiveWebContents(t1);
          const applyPreset = async (f: Partial<ImageFilterProfile>) => {
            const full = clampImageFilter(f);
            if (activeProfileId) {
              store.setServiceFilter(activeProfileId, extractDomain(demoUrl) || '127.0.0.1', full);
            }
            if (wc) {
              await enqueueFilterUpdate(wc, full);
            }
            emitWebState();
            await sleep(1100);
          };

          startClip('filters');
          await applyPreset(DEFAULT_IMAGE_FILTER);
          await applyPreset({ brightness: 0.98, contrast: 1.12, saturate: 1.08, sharpness: 0.25, gamma: 1.06, warmth: 0.16, blackLift: 0.14, fitMode: 'contain' });
          await applyPreset({ brightness: 1.05, contrast: 1.1, saturate: 1.32, sharpness: 0.45, gamma: 1, warmth: 0, fitMode: 'contain' });
          await applyPreset({ brightness: 0.88, contrast: 0.96, saturate: 0.9, sharpness: 0, gamma: 1.05, warmth: 0.55, fitMode: 'contain' });
          await applyPreset({ brightness: 1.0, contrast: 1.08, saturate: 1.12, sharpness: 0.2, gamma: 1.02, warmth: 0.08, fitMode: 'zoom219' });
          await saveShot('filters.png');
          await sleep(400);
          await stopClip();

          mediaPanelOpen = false;
          returnToHome();
          destroyAllTabs();
        }
      }

      // --- CLIP 4: LOCAL PLAYER (MULTI-AUDIO + MKV SUBS) & LIVE TV ---
      if (demoMkv) {
        await sleep(500);
        await win.webContents.executeJavaScript(`(() => {
          const cards = document.querySelectorAll('.home-source-card');
          if (cards[1]) cards[1].click();
        })();`);
        await sleep(450);
        startClip('players');
        await win.webContents.executeJavaScript(`(() => {
          const btn = document.querySelector('.livetv-empty button.primary');
          if (btn) btn.click();
        })();`);
        await sleep(900);
        // Open docked Panel in LocalPlayerView
        await win.webContents.executeJavaScript(`(() => {
          const btns = Array.from(document.querySelectorAll('.livetv-topbar-right button'));
          if (btns[1]) btns[1].click();
        })();`);
        await sleep(800);
        // Click first embedded SRT subtitle button
        await win.webContents.executeJavaScript(`(() => {
          const btns = Array.from(document.querySelectorAll('.local-track-btn:not(:disabled)'));
          const subBtn = btns.find((b) => /SUBRIP|SRT|WEBVTT/i.test(b.textContent || ''));
          if (subBtn) subBtn.click();
        })();`);
        await sleep(1200);
        await saveShot('local-player.png');
        await sleep(800);
        // Return home from local player
        await win.webContents.executeJavaScript(
          `document.querySelector('.livetv-topbar-left button')?.click();`,
        );
        await sleep(400);

        if (demoM3u && activeProfileId) {
          // Open Live TV empty, import local demo M3U URL via form
          await win.webContents.executeJavaScript(`(() => {
            const cards = document.querySelectorAll('.home-source-card');
            if (cards[0]) cards[0].click();
          })();`);
          await sleep(400);
          await win.webContents.executeJavaScript(`(() => {
            const inputs = document.querySelectorAll('.livetv-add-form input');
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
            if (inputs[0]) { setter.call(inputs[0], 'Demo Legal HLS'); inputs[0].dispatchEvent(new Event('input', { bubbles: true })); }
            if (inputs[1]) { setter.call(inputs[1], ${JSON.stringify(demoM3u)}); inputs[1].dispatchEvent(new Event('input', { bubbles: true })); }
            const submit = document.querySelector('.livetv-add-form button[type="submit"]');
            if (submit) submit.click();
          })();`);
          await sleep(1200);
          await win.webContents.executeJavaScript(
            `document.querySelector('.livetv-channel-btn')?.click();`,
          );
          await sleep(1000);
          await win.webContents.executeJavaScript(`(() => {
            const btns = Array.from(document.querySelectorAll('.livetv-topbar-right button'));
            if (btns[0]) btns[0].click();
          })();`);
          await sleep(900);
          await saveShot('livetv.png');
          await sleep(400);
          await win.webContents.executeJavaScript(
            `document.querySelector('.livetv-topbar-left button')?.click();`,
          );
          await sleep(450);
          await win.webContents.executeJavaScript(`(() => {
            const cards = document.querySelectorAll('.home-source-card');
            if (cards[2]) cards[2].click();
          })();`);
          await sleep(900);
          await saveShot('my-youtube.png');
          await sleep(500);
        }
        await stopClip();
      }
    } catch (err) {
      process.stderr.write(`Record suite failed: ${String(err)}\n`);
      dialog.showOpenDialog = origShowOpenDialog;
      app.exit(1);
      return;
    }
    dialog.showOpenDialog = origShowOpenDialog;
    app.exit(0);
    return;
  }

  if (recordDir && mainWindow) {
    const win = mainWindow;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    try {
      fs.mkdirSync(recordDir, { recursive: true });
      let frameIdx = 0;
      let recording = true;
      const grab = async () => {
        if (!recording || win.isDestroyed()) return;
        const img = await win.webContents.capturePage();
        const file = path.join(recordDir, `frame-${String(frameIdx++).padStart(4, '0')}.png`);
        fs.writeFileSync(file, img.toPNG());
      };
      const loop = (async () => {
        while (recording) {
          const t0 = Date.now();
          await grab();
          const wait = Math.max(0, 100 - (Date.now() - t0));
          if (wait > 0) await sleep(wait);
        }
      })();

      await sleep(700);
      // 1. Move real mouse across service rows on Home (hover + arrow hints)
      const moveMouseSmooth = async (x1: number, y1: number, x2: number, y2: number, steps: number) => {
        for (let i = 0; i <= steps; i++) {
          const x = Math.round(x1 + ((x2 - x1) * i) / steps);
          const y = Math.round(y1 + ((y2 - y1) * i) / steps);
          win.webContents.sendInputEvent({ type: 'mouseMove', x, y });
          await sleep(45);
        }
      };
      await moveMouseSmooth(180, 310, 560, 310, 8);
      await sleep(300);
      await moveMouseSmooth(560, 310, 960, 310, 8);
      await sleep(300);
      await moveMouseSmooth(960, 310, 200, 560, 10);
      await sleep(350);

      // 2. Click "+ Add website" modal and type "spot" live into search
      await win.webContents.executeJavaScript(`
        document.querySelector('.topbar-actions button.primary')?.click();
      `);
      await sleep(550);
      const focusSearch = async () =>
        win.webContents.executeJavaScript(`(() => {
          const el = document.querySelector('.modal-panel input[type="search"]');
          if (el) { el.focus(); }
          return Boolean(el);
        })();`);
      await focusSearch();
      for (const ch of 'spot') {
        win.webContents.sendInputEvent({ type: 'char', keyCode: ch });
        await sleep(220);
      }
      await sleep(700);
      // Close Add website modal
      await win.webContents.executeJavaScript(`
        document.querySelector('.modal-panel .modal-header button')?.click();
      `);
      await sleep(450);

      // 3. Toggle Light theme briefly, then back to Dark
      await win.webContents.executeJavaScript(
        `document.querySelector('.topbar-actions button.icon-btn')?.click();`,
      );
      await sleep(1100);
      await win.webContents.executeJavaScript(
        `document.querySelector('.topbar-actions button.icon-btn')?.click();`,
      );
      await sleep(500);

      // 4. Open Settings -> scroll down to show VPN & Backup -> switch to Controls tab
      await win.webContents.executeJavaScript(`(() => {
        const btns = Array.from(document.querySelectorAll('.topbar-actions button'));
        const idx = btns.findIndex((b) => b.classList.contains('icon-btn'));
        if (idx > 0) btns[idx - 1].click();
      })();`);
      await sleep(600);
      await win.webContents.executeJavaScript(`(() => {
        const panel = document.querySelector('.modal-panel');
        if (panel) panel.scrollTo({ top: 380, behavior: 'smooth' });
      })();`);
      await sleep(800);
      await win.webContents.executeJavaScript(
        `document.querySelectorAll('.modal-panel .tab-switch')[1]?.click();`,
      );
      await sleep(600);
      // Simulate real Steam Deck button highlights via IPC event to renderer
      for (const button of ['a', 'y', 'r3', 'lb', 'rb']) {
        win.webContents.send('gamepad:logical-button', {
          button,
          info: { connected: true, style: 'steamdeck', name: 'Steam Deck' },
        });
        await sleep(320);
      }
      await sleep(250);
      await win.webContents.executeJavaScript(
        `document.querySelector('.modal-panel .modal-header button')?.click();`,
      );
      await sleep(450);

      // 5. Enter Incognito mode briefly, then exit
      await win.webContents.executeJavaScript(`(() => {
        const btns = Array.from(document.querySelectorAll('.topbar-actions button'));
        const idx = btns.findIndex((b) => b.classList.contains('icon-btn'));
        if (idx > 1) btns[idx - 2].click();
      })();`);
      await sleep(1100);
      await win.webContents.executeJavaScript(`(() => {
        const btns = Array.from(document.querySelectorAll('.topbar-actions button'));
        const idx = btns.findIndex((b) => b.classList.contains('icon-btn'));
        if (idx > 1) btns[idx - 2].click();
      })();`);
      await sleep(500);

      recording = false;
      await loop;
    } catch (err) {
      process.stderr.write(`Demo recording failed: ${String(err)}\n`);
      app.exit(1);
      return;
    }
    app.exit(0);
    return;
  }

  if (process.env.GENETTA_CAPTURE_WELCOME && mainWindow) {
    const win = mainWindow;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    try {
      const outPath = process.env.GENETTA_CAPTURE_WELCOME;
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      await sleep(1200);
      const img = await win.webContents.capturePage();
      fs.writeFileSync(outPath, img.toPNG());
    } catch (err) {
      process.stderr.write(`Welcome capture failed: ${String(err)}\n`);
      app.exit(1);
      return;
    }
    app.exit(0);
    return;
  }

  if (captureDir && mainWindow) {
    const win = mainWindow;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    try {
      fs.mkdirSync(captureDir, { recursive: true });
      await sleep(900);
      const saveShot = async (name: string) => {
        const img = await win.webContents.capturePage();
        fs.writeFileSync(path.join(captureDir, name), img.toPNG());
      };
      await saveShot('home-dark.png');

      await win.webContents.executeJavaScript(
        `document.querySelector('.topbar-actions button.icon-btn')?.click();`,
      );
      await sleep(400);
      await saveShot('home-light.png');

      // Toggle back to dark theme
      await win.webContents.executeJavaScript(
        `document.querySelector('.topbar-actions button.icon-btn')?.click();`,
      );
      await sleep(300);

      // Open Settings modal (button right before ThemeToggle)
      await win.webContents.executeJavaScript(`(() => {
        const btns = Array.from(document.querySelectorAll('.topbar-actions button'));
        const idx = btns.findIndex((b) => b.classList.contains('icon-btn'));
        if (idx > 0) btns[idx - 1].click();
      })();`);
      await sleep(400);
      await saveShot('settings-general.png');

      // Switch to Controls tab (second .tab-switch)
      await win.webContents.executeJavaScript(
        `document.querySelectorAll('.modal-panel .tab-switch')[1]?.click();`,
      );
      await sleep(450);
      await saveShot('controls.png');
    } catch (err) {
      process.stderr.write(`Screenshot capture failed: ${String(err)}\n`);
      app.exit(1);
      return;
    }
    app.exit(0);
    return;
  }

  startGamepad();

  if (activeProfileId) {
    await autoStartVpnIfEnabled(activeProfileId, null);
    restoreProfileTabsInBackground(activeProfileId);
  }

  if (store.getSettings().autoCheckUpdates) {
    const timer = setTimeout(() => {
      void updater?.checkForUpdates(false);
    }, 2000);
    timer.unref();
  }
});

app.on('will-quit', () => {
  clearSleepTimer();
  stopProgressTimer();
  m3uPlaying = false;
  liveTvActive = false;
  localPlayerPlaying = false;
  localPlayerActive = false;
  clearLocalMediaTokens();
  stopPowerSaveBlocker();
  gamepad?.stop();
  gamepad = null;
  activeProfilePin = null;
  void vpnManager?.stop();
  qrCompanion.stop();
  incognitoFilters.clear();
  void clearIncognitoSession(incognitoPartition);
  void cleanupKWinPipHelper();
});

app.on('window-all-closed', () => {
  snapshotActiveProfileSessionUrls();
  clearSleepTimer();
  stopProgressTimer();
  stopPowerSaveBlocker();
  gamepad?.stop();
  gamepad = null;
  destroyAllTabs();
  activeProfilePin = null;
  void vpnManager?.stop();
  incognitoFilters.clear();
  void clearIncognitoSession(incognitoPartition);
  void cleanupKWinPipHelper();
  app.quit();
});
