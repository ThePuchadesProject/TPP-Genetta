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
  MAX_M3U_BYTES,
  MAX_PLAYLISTS_PER_PROFILE,
  deleteProfileM3uState,
  loadProfileM3uState,
  parseM3uContent,
  saveProfileM3uState,
} from './m3u.js';
import {
  VALID_MULTIVIEW_LAYOUTS,
  computeMultiViewRects,
  getSlotCountForLayout,
  isOverlayMultiViewLayout,
} from './multiview.js';
import {
  AUDIO_EXTENSIONS,
  SUBTITLE_EXTENSIONS,
  VIDEO_EXTENSIONS,
  clearLocalMediaTokens,
  extractEmbeddedSubtitle,
  handleLocalMediaRequest,
  loadSubtitleFile,
  probeLocalMediaTracks,
  registerLocalMediaFiles,
  resolveLocalMediaToken,
  saveSubtitleBesideToken,
  scanFolderForLocalMedia,
} from './localMedia.js';
import {
  buildWebSubtitleSearchUrl,
  computeOpenSubtitlesHash,
  downloadOpenSubtitle,
  parseMediaFilename,
  searchOpenSubtitles,
} from './subtitles.js';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'genetta-media',
    privileges: {
      standard: true,
      secure: true,
      stream: true,
      supportFetchAPI: true,
    },
  },
]);

const WEB_BAR_HEIGHT = 40;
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

interface ManagedTab {
  id: string;
  shortcutId?: string;
  fallbackTitle: string;
  view: WebContentsView;
  warning: 'http' | null;
  hasPlayedMedia: boolean;
  pendingResumePos?: number;
  lastSavedPosSec?: number;
  mediaProgress?: TabMediaProgress | null;
}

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

function applyAppTheme(theme: ThemeMode): void {
  nativeTheme.themeSource = theme === 'light' ? 'light' : 'dark';
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor(
      theme === 'light' ? '#F2F0F4' : theme === 'oled' ? '#000000' : '#10131A',
    );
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
  const topOffset = isFs ? 0 : pipMode ? PIP_BAR_HEIGHT : webBarVisible ? WEB_BAR_HEIGHT : 0;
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
  const topOffset = isFs ? 0 : pipMode ? PIP_BAR_HEIGHT : webBarVisible ? WEB_BAR_HEIGHT : 0;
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
    applySavedFilterToTab(tab);
    scheduleSessionUrlsSnapshot();
    emitWebState();
  });
  wc.on('did-navigate-in-page', () => emitWebState());
  wc.on('did-start-loading', () => emitWebState());
  wc.on('did-stop-loading', () => emitWebState());
  wc.on('audio-state-changed', () => {
    if (!wc.isDestroyed() && wc.isCurrentlyAudible()) {
      tab.hasPlayedMedia = true;
    }
    updatePowerSaveBlocker();
    emitWebState();
  });
  wc.on('page-title-updated', () => emitWebState());
  wc.on('page-favicon-updated', (_event, favicons) => {
    if (!isInc && profileId && tab.shortcutId && favicons.length > 0) {
      void cacheFaviconForShortcut(contentSession, profileId, tab.shortcutId, favicons);
    }
  });
  wc.on('did-finish-load', () => {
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
  ipcMain.handle('app:get-state', (event) => {
    assertTrustedIpcSender(event);
    return buildAppState();
  });

  ipcMain.handle('app:set-incognito', async (event, enabled: unknown) => {
    assertTrustedIpcSender(event);
    if (Boolean(enabled)) {
      enterIncognito();
    } else {
      await exitIncognito();
    }
    return buildAppState();
  });

  ipcMain.handle('settings:update', (event, patch: unknown) => {
    assertTrustedIpcSender(event);
    const obj = (patch && typeof patch === 'object' ? patch : {}) as Partial<AppSettings>;
    const updated = store.updateSettings(obj);
    applyAppTheme(updated.theme);
    gamepad?.setSettings(updated.gamepad);
    updatePowerSaveBlocker();
    if (obj.blockTrackers !== undefined || obj.maxTabs !== undefined) {
      emitWebState();
    }
    return updated;
  });

  ipcMain.handle('profile:create', async (event, input: unknown) => {
    assertTrustedIpcSender(event);
    if (incognitoActive) {
      await exitIncognito();
    }
    const payload = (input && typeof input === 'object' ? input : {}) as CreateProfileInput;
    const summary = store.createProfile(payload);
    const prevProfileId = activeProfileId;
    snapshotActiveProfileSessionUrls(prevProfileId);
    destroyAllTabs();
    m3uPlaying = false;
    liveTvActive = false;
    resetBlockedRequestsCount();
    updatePowerSaveBlocker();
    vpnTransientError = undefined;
    await vpnManager?.stop(prevProfileId ? getProfileSession(prevProfileId) : undefined);
    activeProfileId = summary.id;
    activeProfilePin = payload.pin?.trim() || null;
    emitWebState();
    return { profile: summary, state: buildAppState() };
  });

  ipcMain.handle('profile:verify-pin', (event, profileId: unknown, pin: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || typeof pin !== 'string') return false;
    return store.verifyProfilePin(profileId, pin);
  });

  ipcMain.handle('profile:select', async (event, profileId: unknown, pin: unknown) => {
    assertTrustedIpcSender(event);
    if (incognitoActive) {
      await exitIncognito();
    }
    if (profileId === null) {
      const prevProfileId = activeProfileId;
      snapshotActiveProfileSessionUrls(prevProfileId);
      destroyAllTabs();
      m3uPlaying = false;
      liveTvActive = false;
      resetBlockedRequestsCount();
      updatePowerSaveBlocker();
      vpnTransientError = undefined;
      await vpnManager?.stop(prevProfileId ? getProfileSession(prevProfileId) : undefined);
      activeProfileId = null;
      activeProfilePin = null;
      emitWebState();
      return { ok: true, state: buildAppState() };
    }
    if (typeof profileId !== 'string') return { ok: false, error: 'invalid' };
    const profile = store.getRawProfile(profileId);
    if (!profile) return { ok: false, error: 'not-found' };
    const candidate = typeof pin === 'string' ? pin.trim() : '';
    if (profile.pinHash && profile.pinSalt) {
      if (!store.verifyProfilePin(profileId, candidate)) {
        return { ok: false, error: 'wrong-pin' };
      }
    }
    if (activeProfileId !== profileId) {
      const prevProfileId = activeProfileId;
      snapshotActiveProfileSessionUrls(prevProfileId);
      destroyAllTabs();
      m3uPlaying = false;
      liveTvActive = false;
      resetBlockedRequestsCount();
      updatePowerSaveBlocker();
      vpnTransientError = undefined;
      await vpnManager?.stop(prevProfileId ? getProfileSession(prevProfileId) : undefined);
      activeProfileId = profileId;
      activeProfilePin = profile.pinHash && profile.pinSalt ? candidate : null;
      await autoStartVpnIfEnabled(profileId, activeProfilePin);
      restoreProfileTabsInBackground(profileId);
      emitWebState();
    }
    return { ok: true, state: buildAppState() };
  });

  ipcMain.handle('profile:delete', async (event, profileId: unknown, pin?: unknown) => {
    assertTrustedIpcSender(event);
    if (incognitoActive) {
      await exitIncognito();
    }
    if (typeof profileId !== 'string') return { ok: false, error: 'invalid' };
    const profile = store.getRawProfile(profileId);
    if (!profile) return { ok: false, error: 'not-found' };

    const isUnlockedActive = activeProfileId === profileId;
    if (!isUnlockedActive && profile.pinHash && profile.pinSalt) {
      const candidate = typeof pin === 'string' ? pin : '';
      if (!store.verifyProfilePin(profileId, candidate)) {
        return { ok: false, error: 'wrong-pin' };
      }
    }

    const removed = store.deleteProfile(profileId);
    if (removed) {
      deleteProfileM3uState(app.getPath('userData'), profileId);
      if (activeProfileId === profileId) {
        destroyAllTabs();
        m3uPlaying = false;
        liveTvActive = false;
        localPlayerPlaying = false;
        localPlayerActive = false;
        clearLocalMediaTokens();
        updatePowerSaveBlocker();
        vpnTransientError = undefined;
        await vpnManager?.stop(getProfileSession(profileId));
        activeProfileId = null;
        activeProfilePin = null;
        emitWebState();
      }
      await clearProfilePartition(profileId, true);
    }
    return { ok: removed, state: buildAppState() };
  });

  ipcMain.handle('vpn:import', async (event) => {
    assertTrustedIpcSender(event);
    if (incognitoActive || !activeProfileId) {
      return { ok: false, error: 'no-profile' };
    }
    const pickerOptions: Electron.OpenDialogOptions = {
      properties: ['openFile'],
      filters: [{ name: 'WireGuard', extensions: ['conf'] }],
    };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, pickerOptions)
      : await dialog.showOpenDialog(pickerOptions);
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    const filePath = result.filePaths[0];
    let raw: string;
    try {
      const stat = fs.statSync(filePath);
      if (stat.size > 16 * 1024) {
        return { ok: false, error: 'invalid-size' };
      }
      raw = fs.readFileSync(filePath, 'utf-8');
    } catch {
      return { ok: false, error: 'read-failed' };
    }

    let parsed: ReturnType<typeof parseWireGuardConf>;
    try {
      parsed = parseWireGuardConf(raw);
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'invalid-config',
      };
    }

    await vpnManager?.stop(getProfileSession(activeProfileId));
    vpnTransientError = undefined;
    applyWebRtcPolicyToOpenTabs(false);
    const record = encryptVpnConf(
      parsed.sanitizedConf,
      parsed.endpoint,
      parsed.address,
      app.getPath('userData'),
      activeProfilePin,
    );
    store.setProfileVpnRecord(activeProfileId, record);
    store.setProfileVpnEnabled(activeProfileId, false);
    emitAppState();
    emitWebState();
    return { ok: true, state: buildAppState() };
  });

  ipcMain.handle('vpn:set-enabled', async (event, enabled: unknown) => {
    assertTrustedIpcSender(event);
    if (incognitoActive || !activeProfileId) {
      return { ok: false, error: 'no-profile' };
    }
    const want = Boolean(enabled);
    if (!want) {
      vpnTransientError = undefined;
      store.setProfileVpnEnabled(activeProfileId, false);
      await vpnManager?.stop(getProfileSession(activeProfileId));
      applyWebRtcPolicyToOpenTabs(false);
      emitAppState();
      emitWebState();
      return { ok: true, state: buildAppState() };
    }

    const { record } = store.getProfileVpnRecord(activeProfileId);
    if (!record) {
      return { ok: false, error: 'not-configured', state: buildAppState() };
    }
    store.setProfileVpnEnabled(activeProfileId, true);
    const res = await startVpnForProfile(activeProfileId, activeProfilePin);
    return { ok: res.ok, error: res.error, state: buildAppState() };
  });

  ipcMain.handle('vpn:remove', async (event) => {
    assertTrustedIpcSender(event);
    if (incognitoActive || !activeProfileId) {
      return { ok: false, error: 'no-profile' };
    }
    vpnTransientError = undefined;
    await vpnManager?.stop(getProfileSession(activeProfileId));
    applyWebRtcPolicyToOpenTabs(false);
    store.setProfileVpnRecord(activeProfileId, null);
    emitAppState();
    emitWebState();
    return { ok: true, state: buildAppState() };
  });

  ipcMain.handle('profile:clear-cache', async (event, profileId: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || profileId !== activeProfileId) {
      return { ok: false };
    }
    await clearProfileCacheOnly(profileId);
    return { ok: true };
  });

  ipcMain.handle('profile:clear-data', async (event, profileId: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || profileId !== activeProfileId) {
      return { ok: false };
    }
    destroyAllTabs();
    await clearProfilePartition(profileId, false);
    store.clearContinueWatching(profileId);
    store.clearProfileLastSessionUrls(profileId);
    emitAppState();
    emitWebState();
    return { ok: true };
  });

  ipcMain.handle(
    'profile:remove-continue-watching',
    (event, profileId: unknown, url: unknown) => {
      assertTrustedIpcSender(event);
      if (
        typeof profileId !== 'string' ||
        profileId !== activeProfileId ||
        typeof url !== 'string'
      ) {
        return null;
      }
      return store.removeContinueWatching(profileId, url);
    },
  );

  ipcMain.handle('profile:update-locale', (event, profileId: unknown, locale: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || typeof locale !== 'string') return null;
    if (profileId !== activeProfileId) return null;
    const updated = store.updateProfileLocale(profileId, locale as LocaleCode);
    if (updated) {
      const partSession = getProfileSession(profileId);
      const ua = buildHonestUserAgent(partSession.getUserAgent());
      partSession.setUserAgent(ua, localeToAcceptLanguage(updated.locale));
    }
    return updated;
  });

  ipcMain.handle('profile:get-storage-info', (event, profileId: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || profileId !== activeProfileId) {
      return {
        shortcutsCount: 0,
        filtersCount: 0,
        continueWatchingCount: 0,
        vpnConfigured: false,
        vpnPinProtected: false,
        partitionBytes: 0,
      };
    }
    const counts = store.getProfileStorageCounts(profileId);
    const partDir = /^[a-zA-Z0-9-]+$/.test(profileId)
      ? path.join(app.getPath('userData'), 'Partitions', `profile-${profileId}`)
      : '';
    return {
      ...counts,
      partitionBytes: partDir ? getDirSizeBytes(partDir) : 0,
    };
  });

  ipcMain.handle('settings:export-backup', async (event) => {
    assertTrustedIpcSender(event);
    const opts: Electron.SaveDialogOptions = {
      defaultPath: 'tpp-genetta-backup.json',
      filters: [{ name: 'JSON', extensions: ['json'] }],
    };
    const result = mainWindow
      ? await dialog.showSaveDialog(mainWindow, opts)
      : await dialog.showSaveDialog(opts);
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true };
    }
    try {
      const payload = store.exportSafeBackup();
      fs.writeFileSync(result.filePath, JSON.stringify(payload, null, 2) + '\n', {
        encoding: 'utf-8',
        mode: 0o600,
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'write-failed' };
    }
  });

  ipcMain.handle('settings:import-backup', async (event) => {
    assertTrustedIpcSender(event);
    const opts: Electron.OpenDialogOptions = {
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, opts)
      : await dialog.showOpenDialog(opts);
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    try {
      const stat = fs.statSync(result.filePaths[0]);
      if (stat.size > 5 * 1024 * 1024) {
        return { ok: false, error: 'too-large' };
      }
      const parsed = JSON.parse(fs.readFileSync(result.filePaths[0], 'utf-8')) as unknown;
      const { importedProfiles } = store.importSafeBackup(parsed);
      const s = store.getSettings();
      applyAppTheme(s.theme);
      gamepad?.setSettings(s.gamepad);
      emitAppState();
      return { ok: true, importedProfiles, state: buildAppState() };
    } catch {
      return { ok: false, error: 'invalid-backup' };
    }
  });

  ipcMain.handle(
    'profile:update-appearance',
    (
      event,
      profileId: unknown,
      patch: unknown,
    ) => {
      assertTrustedIpcSender(event);
      if (typeof profileId !== 'string' || profileId !== activeProfileId) return null;
      const obj = (patch && typeof patch === 'object' ? patch : {}) as {
        avatarColor?: string;
        avatarIcon?: ProfileAvatarIcon;
      };
      const updated = store.updateProfileAppearance(profileId, obj);
      if (updated) emitAppState();
      return updated;
    },
  );

  ipcMain.handle('profile:pick-avatar-image', async (event) => {
    assertTrustedIpcSender(event);
    const pickerOptions: Electron.OpenDialogOptions = {
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, pickerOptions)
      : await dialog.showOpenDialog(pickerOptions);
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    try {
      const filePath = result.filePaths[0];
      const stat = fs.statSync(filePath);
      if (stat.size === 0 || stat.size > 5 * 1024 * 1024) {
        return { ok: false, error: 'invalid-size' };
      }
      const buffer = fs.readFileSync(filePath);
      const mime = detectSafeImageMime(buffer);
      if (mime !== 'image/png' && mime !== 'image/jpeg' && mime !== 'image/webp') {
        return { ok: false, error: 'invalid-image' };
      }
      let img = nativeImage.createFromBuffer(buffer);
      if (img.isEmpty()) {
        return { ok: false, error: 'invalid-image' };
      }
      const sz = img.getSize();
      const side = Math.min(sz.width, sz.height);
      if (side <= 0) {
        return { ok: false, error: 'invalid-image' };
      }
      if (sz.width !== sz.height) {
        img = img.crop({
          x: Math.floor((sz.width - side) / 2),
          y: Math.floor((sz.height - side) / 2),
          width: side,
          height: side,
        });
      }
      let resized = side > 128 ? img.resize({ width: 128, height: 128 }) : img;
      let dataUrl = resized.toDataURL();
      if (dataUrl.length > 140_000) {
        resized = img.resize({ width: 96, height: 96 });
        dataUrl = resized.toDataURL();
      }
      if (dataUrl.length > 160_000 || !dataUrl.startsWith('data:image/png;base64,')) {
        return { ok: false, error: 'invalid-image' };
      }
      return { ok: true, dataUrl };
    } catch {
      return { ok: false, error: 'read-failed' };
    }
  });

  ipcMain.handle(
    'profile:update',
    (event, profileId: unknown, rawInput: unknown) => {
      assertTrustedIpcSender(event);
      if (typeof profileId !== 'string') {
        return { ok: false, error: 'invalid' };
      }
      const profile = store.getRawProfile(profileId);
      if (!profile) {
        return { ok: false, error: 'not-found' };
      }
      const input = (
        rawInput && typeof rawInput === 'object' ? rawInput : {}
      ) as UpdateProfileInput;

      const hasExistingPin = Boolean(profile.pinHash && profile.pinSalt);
      const isUnlockedActive = activeProfileId === profileId;
      const touchingPin = input.newPin !== undefined;

      if (hasExistingPin && (!isUnlockedActive || touchingPin)) {
        const candidate = typeof input.currentPin === 'string' ? input.currentPin.trim() : '';
        if (!store.verifyProfilePin(profileId, candidate)) {
          return { ok: false, error: 'wrong-pin' };
        }
      }

      if (input.name !== undefined && !input.name.trim()) {
        return { ok: false, error: 'name-required' };
      }

      if (typeof input.newPin === 'string') {
        const cleanNew = input.newPin.trim();
        if (cleanNew.length < 4 || cleanNew.length > 12) {
          return { ok: false, error: 'pin-length' };
        }
      }

      if (touchingPin) {
        const { record } = store.getProfileVpnRecord(profileId);
        if (record) {
          const oldPin =
            typeof input.currentPin === 'string' && input.currentPin.trim()
              ? input.currentPin.trim()
              : activeProfilePin;
          const nextPin =
            typeof input.newPin === 'string' ? input.newPin.trim() : null;
          try {
            const plain = decryptVpnConf(record, app.getPath('userData'), oldPin);
            const reencrypted = encryptVpnConf(
              plain,
              record.endpoint,
              record.address,
              app.getPath('userData'),
              nextPin,
            );
            store.setProfileVpnRecord(profileId, reencrypted);
          } catch {
            return { ok: false, error: 'vpn-reencrypt-failed' };
          }
        }
      }

      const updated = store.updateProfile(profileId, input);
      if (!updated) {
        return { ok: false, error: 'not-found' };
      }

      if (profileId === activeProfileId) {
        if (touchingPin) {
          activeProfilePin =
            typeof input.newPin === 'string' ? input.newPin.trim() : null;
        }
        if (input.locale) {
          const partSession = getProfileSession(profileId);
          const ua = buildHonestUserAgent(partSession.getUserAgent());
          partSession.setUserAgent(ua, localeToAcceptLanguage(updated.locale));
        }
      }

      emitAppState();
      return { ok: true, profile: updated, state: buildAppState() };
    },
  );

  ipcMain.handle('profile:reorder', (event, orderedIds: unknown) => {
    assertTrustedIpcSender(event);
    if (!Array.isArray(orderedIds)) {
      return { ok: false };
    }
    store.reorderProfiles(orderedIds.filter((x): x is string => typeof x === 'string'));
    emitAppState();
    return { ok: true, state: buildAppState() };
  });

  ipcMain.handle('profile:update-shortcuts', (event, profileId: unknown, shortcuts: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || !Array.isArray(shortcuts)) return null;
    if (profileId !== activeProfileId) return null;
    return store.updateShortcuts(profileId, shortcuts as ServiceShortcut[]);
  });

  ipcMain.handle(
    'web:open',
    (
      event,
      rawUrl: unknown,
      shortcutId?: unknown,
      resumeAtSec?: unknown,
      forceNewTab?: unknown,
    ) => {
      assertTrustedIpcSender(event);
      if (!incognitoActive && !activeProfileId) return { ok: false, error: 'no-profile' };
      if (typeof rawUrl !== 'string') return { ok: false, error: 'invalid' };
      const checked = validateServiceUrl(rawUrl);
      if (!checked.ok || !checked.url) return { ok: false, error: checked.error ?? 'invalid' };

      const profile =
        !incognitoActive && activeProfileId
          ? store.getRawProfile(activeProfileId)
          : undefined;
      if (profile?.isKids && !isHostAllowedForKids(checked.url, profile.allowedDomains)) {
        emitBlockedKids(checked.url);
        return { ok: false, error: 'kids-blocked' };
      }

      const sId = typeof shortcutId === 'string' ? shortcutId : undefined;
      const resumePos =
        !incognitoActive &&
        typeof resumeAtSec === 'number' &&
        Number.isFinite(resumeAtSec) &&
        resumeAtSec >= 5
          ? resumeAtSec
          : undefined;
      const launchUrl = buildResumeUrl(checked.url, resumePos);
      const normTarget = normalizeUrlForMatch(checked.url);
      const wantForceNew = Boolean(forceNewTab);

      // Reuse an existing tab when resuming from Continue watching (exact URL match)
      // or when already at maxTabs (so clicking an open site switches cleanly instead of erroring).
      if ((resumePos !== undefined || tabs.size >= getMaxTabs()) && !wantForceNew) {
        for (const id of tabOrder) {
          const tab = tabs.get(id);
          const wc = getLiveWebContents(tab);
          if (!tab || !wc) continue;
          const matchesUrl = normalizeUrlForMatch(wc.getURL()) === normTarget;
          const matchesShortcut = Boolean(sId && tab.shortcutId === sId);
          if (resumePos !== undefined ? matchesUrl : matchesShortcut || matchesUrl) {
            activeTabId = tab.id;
            webVisible = true;
            webBarVisible = true;
            if (resumePos) {
              tab.pendingResumePos = resumePos;
              scheduleResumeSeek(tab);
            }
            updateWebViewBounds();
            emitWebState();
            return { ok: true, isHttps: checked.isHttps };
          }
        }
      }

      if (tabs.size >= getMaxTabs()) {
        return { ok: false, error: 'max-tabs' };
      }

      const tab = createTabForProfile(
        incognitoActive ? null : activeProfileId,
        launchUrl,
        Boolean(checked.isHttps),
        sId,
      );
      if (resumePos) {
        tab.pendingResumePos = resumePos;
      }
      activeTabId = tab.id;
      webVisible = true;
      webBarVisible = true;
      updateWebViewBounds();
      tab.view.webContents.loadURL(launchUrl).catch(() => {});
      scheduleSessionUrlsSnapshot();
      emitWebState();
      return { ok: true, isHttps: checked.isHttps };
    },
  );

  ipcMain.handle('web:duplicate-site-tab', (event) => {
    assertTrustedIpcSender(event);
    if (!incognitoActive && !activeProfileId) return { ok: false, error: 'no-profile' };
    if (tabs.size >= getMaxTabs()) {
      return { ok: false, error: 'max-tabs' };
    }
    const currentTab = activeTabId ? tabs.get(activeTabId) : undefined;
    const currentWc = getLiveWebContents(currentTab);
    if (!currentTab || !currentWc) {
      return { ok: false, error: 'no-tab' };
    }

    const profile =
      !incognitoActive && activeProfileId
        ? store.getRawProfile(activeProfileId)
        : undefined;
    let targetUrl = '';
    if (currentTab.shortcutId && profile) {
      const sc = profile.shortcuts.find((s) => s.id === currentTab.shortcutId);
      if (sc?.url) targetUrl = sc.url;
    }
    if (!targetUrl) {
      const rawCurrent = currentWc.getURL();
      try {
        targetUrl = new URL(rawCurrent).origin;
      } catch {
        targetUrl = rawCurrent;
      }
    }

    const checked = validateServiceUrl(targetUrl);
    if (!checked.ok || !checked.url) {
      return { ok: false, error: 'invalid' };
    }
    if (profile?.isKids && !isHostAllowedForKids(checked.url, profile.allowedDomains)) {
      emitBlockedKids(checked.url);
      return { ok: false, error: 'kids-blocked' };
    }

    const newTab = createTabForProfile(
      incognitoActive ? null : activeProfileId,
      checked.url,
      Boolean(checked.isHttps),
      currentTab.shortcutId,
    );
    activeTabId = newTab.id;
    webVisible = true;
    webBarVisible = true;
    updateWebViewBounds();
    newTab.view.webContents.loadURL(checked.url).catch(() => {});
    emitWebState();
    return { ok: true };
  });

  ipcMain.handle('web:switch-tab', (event, tabId: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof tabId !== 'string' || !tabs.has(tabId)) return { ok: false };
    activeTabId = tabId;
    webVisible = true;
    webBarVisible = true;
    updateWebViewBounds();
    emitWebState();
    return { ok: true };
  });

  ipcMain.handle('web:close-tab', async (event, tabId: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof tabId !== 'string') return { ok: false };
    const tab = tabs.get(tabId);
    if (!tab) return { ok: false };
    await saveTabProgress(tab);
    destroyTab(tabId);
    scheduleSessionUrlsSnapshot();
    updateWebViewBounds();
    emitWebState();
    return { ok: true };
  });

  ipcMain.handle('web:tab-media', async (event, tabId: unknown, action: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof tabId !== 'string') return false;
    const tab = tabs.get(tabId);
    if (!tab || tab.view.webContents.isDestroyed()) return false;
    const wc = tab.view.webContents;
    if (action === 'toggle-mute') {
      tab.hasPlayedMedia = true;
      wc.setAudioMuted(!wc.isAudioMuted());
      updatePowerSaveBlocker();
      emitWebState();
      return true;
    }
    if (action === 'toggle-play') {
      tab.hasPlayedMedia = true;
      const isCurrentlyPlaying = tab.mediaProgress
        ? !tab.mediaProgress.paused
        : wc.isCurrentlyAudible();
      const desired: 'pause' | 'play' = isCurrentlyPlaying ? 'pause' : 'play';
      let ok = await controlMedia(wc, 'toggle-play', undefined, desired);
      if (!ok) {
        ok = await triggerOwnMprisPlayPause();
      }
      if (!ok && !wc.isDestroyed()) {
        wc.sendInputEvent({ type: 'keyDown', keyCode: 'MediaPlayPause' });
        wc.sendInputEvent({ type: 'keyUp', keyCode: 'MediaPlayPause' });
      }
      updatePowerSaveBlocker();
      emitWebState();
      const timer = setTimeout(() => {
        updatePowerSaveBlocker();
        void pollHomeMediaProgress();
        emitWebState();
      }, 250);
      timer.unref();
      return ok;
    }
    return false;
  });

  ipcMain.handle('web:close', (event) => {
    assertTrustedIpcSender(event);
    returnToHome();
    return { ok: true };
  });

  ipcMain.handle('web:nav', (event, action: unknown, url?: unknown) => {
    assertTrustedIpcSender(event);
    const activeTab = activeTabId ? tabs.get(activeTabId) : undefined;
    if (!activeTab || activeTab.view.webContents.isDestroyed()) return { ok: false };
    const wc = activeTab.view.webContents;
    if (action === 'back' && wc.navigationHistory.canGoBack()) {
      wc.navigationHistory.goBack();
      return { ok: true };
    }
    if (action === 'forward' && wc.navigationHistory.canGoForward()) {
      wc.navigationHistory.goForward();
      return { ok: true };
    }
    if (action === 'reload') {
      wc.reload();
      return { ok: true };
    }
    if (action === 'go' && typeof url === 'string' && (incognitoActive || activeProfileId)) {
      const checked = validateServiceUrl(url);
      if (!checked.ok || !checked.url) return { ok: false, error: checked.error ?? 'invalid' };
      const profile =
        !incognitoActive && activeProfileId
          ? store.getRawProfile(activeProfileId)
          : undefined;
      if (profile?.isKids && !isHostAllowedForKids(checked.url, profile.allowedDomains)) {
        emitBlockedKids(checked.url);
        return { ok: false, error: 'kids-blocked' };
      }
      activeTab.warning = checked.isHttps ? null : 'http';
      wc.loadURL(checked.url).catch(() => {});
      emitWebState();
      return { ok: true, isHttps: checked.isHttps };
    }
    return { ok: false };
  });

  ipcMain.handle('web:set-bar-visible', (event, visible: unknown) => {
    assertTrustedIpcSender(event);
    webBarVisible = Boolean(visible);
    updateWebViewBounds();
    emitWebState();
    return webBarVisible;
  });

  ipcMain.handle('window:toggle-fullscreen', (event) => {
    assertTrustedIpcSender(event);
    if (!mainWindow) return false;
    const next = !mainWindow.isFullScreen();
    setFullscreenMode(next);
    return next;
  });

  ipcMain.handle('window:set-pip', (event, enabled: unknown) => {
    assertTrustedIpcSender(event);
    return setPipMode(Boolean(enabled));
  });

  ipcMain.handle('keyboard:set-capture', (event, enabled: unknown) => {
    assertTrustedIpcSender(event);
    keyboardCaptureMode = Boolean(enabled);
  });

  ipcMain.handle('system:add-to-steam', async (event) => {
    assertTrustedIpcSender(event);
    const res = await addToSteam(app.getAppPath());
    emitAppState();
    return res;
  });

  ipcMain.handle('system:open-issues', async (event) => {
    assertTrustedIpcSender(event);
    await shell.openExternal(
      'https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose',
    );
    return true;
  });

  const ALLOWED_EXTERNAL_LINKS: Record<
    'github' | 'linkedin' | 'website' | 'releases',
    string
  > = {
    github: 'https://github.com/ThePuchadesProject',
    linkedin: 'https://www.linkedin.com/in/joselupuchades/',
    website: 'https://thepuchadesproject.com',
    releases: 'https://github.com/ThePuchadesProject/TPP-Genetta/releases',
  };

  ipcMain.handle('system:open-external', async (event, target: unknown) => {
    assertTrustedIpcSender(event);
    if (
      target !== 'github' &&
      target !== 'linkedin' &&
      target !== 'website' &&
      target !== 'releases'
    ) {
      return false;
    }
    await shell.openExternal(ALLOWED_EXTERNAL_LINKS[target]);
    return true;
  });

  ipcMain.handle('system:quit-app', async (event) => {
    assertTrustedIpcSender(event);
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
    return true;
  });

  ipcMain.handle('system:copy-diagnostics', (event) => {
    assertTrustedIpcSender(event);
    const lines = [
      `TPP Genetta: v${app.getVersion()}`,
      `Engine: Electron ${process.versions.electron} / Chrome ${process.versions.chrome}`,
      `Widevine CDM: ${widevineStatus.version ?? widevineStatus.state}`,
      `Platform: ${process.platform} ${process.arch} (SteamOS: ${isSteamOS() ? 'yes' : 'no'})`,
      `Video decode mode: ${store.getSettings().videoDecodeMode}`,
      `Session type: ${process.env.XDG_SESSION_TYPE || 'unknown'}`,
    ];
    clipboard.writeText(lines.join('\n'));
    return true;
  });

  ipcMain.handle('updater:get-state', (event) => {
    assertTrustedIpcSender(event);
    return updater?.getState() ?? null;
  });

  ipcMain.handle('updater:check', async (event) => {
    assertTrustedIpcSender(event);
    if (!updater) return null;
    return updater.checkForUpdates(true);
  });

  ipcMain.handle('updater:install', async (event) => {
    assertTrustedIpcSender(event);
    if (!updater) return null;
    return updater.installUpdate(() => {
      clearSleepTimer();
      gamepad?.stop();
      gamepad = null;
      destroyAllTabs();
    });
  });

  ipcMain.handle('web:set-bar-focus', (event, focused: unknown) => {
    assertTrustedIpcSender(event);
    const next = Boolean(focused) && webVisible;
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
    emitWebState();
    return webBarGamepadFocused;
  });

  ipcMain.handle('media:set-panel-open', (event, open: unknown) => {
    assertTrustedIpcSender(event);
    mediaPanelOpen = Boolean(open) && !pipMode;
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
    updateWebViewBounds();
    emitWebState();
    return mediaPanelOpen;
  });

  ipcMain.handle('multiview:set-layout', (event, layout: unknown) => {
    assertTrustedIpcSender(event);
    if (
      typeof layout !== 'string' ||
      !VALID_MULTIVIEW_LAYOUTS.has(layout as MultiViewLayout)
    ) {
      return false;
    }
    if (pipMode && layout !== 'single') {
      return false;
    }
    if (layout === 'pip-overlay-2' && tabs.size < 3) {
      return false;
    }
    if (layout !== 'single' && tabs.size < 2) {
      return false;
    }
    multiViewLayout = layout as MultiViewLayout;
    syncMultiViewSlots();
    updateWebViewBounds();
    emitWebState();
    return true;
  });

  ipcMain.handle('multiview:set-panel-open', (event, open: unknown) => {
    assertTrustedIpcSender(event);
    multiViewPanelOpen = Boolean(open) && !pipMode;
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
    updateWebViewBounds();
    emitWebState();
    return multiViewPanelOpen;
  });

  ipcMain.handle(
    'multiview:assign-slot',
    (event, slotIndex: unknown, tabId: unknown) => {
      assertTrustedIpcSender(event);
      if (
        typeof slotIndex !== 'number' ||
        !Number.isInteger(slotIndex) ||
        slotIndex < 0 ||
        slotIndex >= MAX_MULTIVIEW_SLOTS ||
        typeof tabId !== 'string' ||
        !tabs.has(tabId)
      ) {
        return false;
      }
      syncMultiViewSlots();
      const prevTabInSlot = multiViewSlotTabIds[slotIndex];
      const existingSlotOfTab = multiViewSlotTabIds.indexOf(tabId);
      while (multiViewSlotTabIds.length <= slotIndex) {
        multiViewSlotTabIds.push('');
      }
      multiViewSlotTabIds[slotIndex] = tabId;
      if (existingSlotOfTab !== -1 && existingSlotOfTab !== slotIndex) {
        multiViewSlotTabIds[existingSlotOfTab] = prevTabInSlot ?? '';
      }
      multiViewSlotTabIds = multiViewSlotTabIds.filter((id) => tabs.has(id));
      activeTabId = tabId;
      updateWebViewBounds();
      emitWebState();
      return true;
    },
  );

  ipcMain.handle('multiview:swap-slots', (event, a: unknown, b: unknown) => {
    assertTrustedIpcSender(event);
    if (
      typeof a !== 'number' ||
      typeof b !== 'number' ||
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      a < 0 ||
      b < 0 ||
      a >= multiViewSlotTabIds.length ||
      b >= multiViewSlotTabIds.length ||
      a === b
    ) {
      return false;
    }
    const tmp = multiViewSlotTabIds[a];
    multiViewSlotTabIds[a] = multiViewSlotTabIds[b];
    multiViewSlotTabIds[b] = tmp;
    updateWebViewBounds();
    emitWebState();
    return true;
  });

  ipcMain.handle('multiview:solo-audio', (event, targetTabId?: unknown) => {
    assertTrustedIpcSender(event);
    const target =
      typeof targetTabId === 'string' && tabs.has(targetTabId)
        ? targetTabId
        : activeTabId;
    if (!target || !tabs.has(target)) return false;
    for (const [id, tab] of tabs.entries()) {
      const wc = getLiveWebContents(tab);
      if (!wc) continue;
      tab.hasPlayedMedia = true;
      wc.setAudioMuted(id !== target);
    }
    activeTabId = target;
    updatePowerSaveBlocker();
    emitWebState();
    return true;
  });

  ipcMain.handle('multiview:unmute-all', (event) => {
    assertTrustedIpcSender(event);
    for (const tab of tabs.values()) {
      const wc = getLiveWebContents(tab);
      if (!wc) continue;
      wc.setAudioMuted(false);
    }
    updatePowerSaveBlocker();
    emitWebState();
    return true;
  });

  ipcMain.handle('multiview:pause-all', (event) => {
    assertTrustedIpcSender(event);
    for (const tab of tabs.values()) {
      const wc = getLiveWebContents(tab);
      if (!wc) continue;
      void controlMedia(wc, 'pause');
    }
    updatePowerSaveBlocker();
    emitWebState();
    return true;
  });

  ipcMain.handle('multiview:set-style', (event, patch: unknown) => {
    assertTrustedIpcSender(event);
    if (!patch || typeof patch !== 'object') return false;
    const obj = patch as {
      backgroundColor?: unknown;
      gap?: unknown;
      overlayCorner?: unknown;
      overlaySize?: unknown;
    };
    const nextPatch: Partial<AppSettings> = {};
    if (
      typeof obj.backgroundColor === 'string' &&
      /^#[0-9a-fA-F]{6}$/.test(obj.backgroundColor)
    ) {
      nextPatch.multiViewBgColor = obj.backgroundColor;
    }
    if (obj.gap === 0 || obj.gap === 6 || obj.gap === 12) {
      nextPatch.multiViewGap = obj.gap;
    }
    if (
      obj.overlayCorner === 'top-left' ||
      obj.overlayCorner === 'top-right' ||
      obj.overlayCorner === 'bottom-left' ||
      obj.overlayCorner === 'bottom-right'
    ) {
      nextPatch.multiViewOverlayCorner = obj.overlayCorner as MultiViewOverlayCorner;
    }
    if (
      obj.overlaySize === 'small' ||
      obj.overlaySize === 'medium' ||
      obj.overlaySize === 'large'
    ) {
      nextPatch.multiViewOverlaySize = obj.overlaySize as MultiViewOverlaySize;
    }
    store.updateSettings(nextPatch);
    updateWebViewBounds();
    emitAppState();
    emitWebState();
    return true;
  });

  ipcMain.handle('multiview:save-preset', (event, rawName: unknown) => {
    assertTrustedIpcSender(event);
    if (incognitoActive || !activeProfileId) {
      return { ok: false, error: 'no-profile' };
    }
    if (multiViewLayout === 'single') {
      return { ok: false, error: 'single-layout' };
    }
    const name = typeof rawName === 'string' ? rawName.trim().slice(0, 40) : '';
    if (!name) return { ok: false, error: 'invalid-name' };

    syncMultiViewSlots();
    const urls: string[] = [];
    const titles: string[] = [];
    for (const id of multiViewSlotTabIds) {
      const tab = tabs.get(id);
      const wc = getLiveWebContents(tab);
      if (!tab || !wc) continue;
      const u = wc.getURL();
      const checked = validateServiceUrl(u);
      if (!checked.ok || !checked.url) continue;
      urls.push(checked.url);
      titles.push((wc.getTitle() || tab.fallbackTitle || extractDomain(checked.url) || checked.url).slice(0, 60));
      if (urls.length >= MAX_MULTIVIEW_SLOTS) break;
    }
    if (urls.length < 2) {
      return { ok: false, error: 'need-two-tabs' };
    }
    const s = store.getSettings();
    const updated = store.saveMultiViewPreset(activeProfileId, {
      name,
      layout: multiViewLayout,
      urls,
      titles,
      backgroundColor: s.multiViewBgColor,
      gap: s.multiViewGap,
      overlayCorner: s.multiViewOverlayCorner,
      overlaySize: s.multiViewOverlaySize,
    });
    if (!updated) return { ok: false, error: 'save-failed' };
    emitAppState();
    return { ok: true, profile: updated };
  });

  ipcMain.handle('multiview:delete-preset', (event, presetId: unknown) => {
    assertTrustedIpcSender(event);
    if (incognitoActive || !activeProfileId || typeof presetId !== 'string') {
      return { ok: false };
    }
    const updated = store.deleteMultiViewPreset(activeProfileId, presetId);
    if (!updated) return { ok: false };
    emitAppState();
    return { ok: true, profile: updated };
  });

  ipcMain.handle('multiview:launch-preset', async (event, presetId: unknown) => {
    assertTrustedIpcSender(event);
    if (incognitoActive || !activeProfileId || typeof presetId !== 'string') {
      return { ok: false, error: 'no-profile' };
    }
    const profile = store.getRawProfile(activeProfileId);
    if (!profile) return { ok: false, error: 'no-profile' };
    if (profile.isKids) return { ok: false, error: 'kids-blocked' };
    const preset = profile.multiViewPresets?.find((p) => p.id === presetId);
    if (!preset) return { ok: false, error: 'not-found' };

    const validUrls: string[] = [];
    for (const rawUrl of preset.urls) {
      const checked = validateServiceUrl(rawUrl);
      if (!checked.ok || !checked.url) continue;
      validUrls.push(checked.url);
      if (validUrls.length >= MAX_MULTIVIEW_SLOTS) break;
    }
    if (validUrls.length < 2) return { ok: false, error: 'invalid' };

    if (activeTabId) {
      const activeTab = tabs.get(activeTabId);
      if (activeTab) {
        try {
          await saveTabProgress(activeTab);
        } catch {
          // Proceed with launch
        }
      }
    }

    destroyAllTabs();

    const stylePatch: Partial<AppSettings> = {};
    if (preset.backgroundColor) stylePatch.multiViewBgColor = preset.backgroundColor;
    if (preset.gap === 0 || preset.gap === 6 || preset.gap === 12) {
      stylePatch.multiViewGap = preset.gap;
    }
    if (preset.overlayCorner) stylePatch.multiViewOverlayCorner = preset.overlayCorner;
    if (preset.overlaySize) stylePatch.multiViewOverlaySize = preset.overlaySize;
    if (Object.keys(stylePatch).length > 0) {
      store.updateSettings(stylePatch);
    }

    const created: ManagedTab[] = [];
    for (const url of validUrls) {
      const shortcutId = findMatchingShortcutId(activeProfileId, url);
      const tab = createTabForProfile(
        activeProfileId,
        url,
        url.startsWith('https://'),
        shortcutId,
      );
      created.push(tab);
    }

    let targetLayout: MultiViewLayout = VALID_MULTIVIEW_LAYOUTS.has(preset.layout)
      ? preset.layout
      : 'split-h';
    if (targetLayout === 'pip-overlay-2' && created.length < 3) {
      targetLayout = 'pip-overlay';
    } else if (created.length < 2) {
      targetLayout = 'single';
    }

    multiViewLayout = targetLayout;
    multiViewSlotTabIds = created.map((t) => t.id);
    activeTabId = created[0].id;
    webVisible = true;
    webBarVisible = true;
    mediaPanelOpen = false;
    multiViewPanelOpen = false;
    updateWebViewBounds();
    for (let i = 0; i < created.length; i++) {
      created[i].view.webContents.loadURL(validUrls[i]).catch(() => {});
    }
    scheduleSessionUrlsSnapshot();
    emitAppState();
    emitWebState();
    return { ok: true };
  });

  ipcMain.handle('media:set-filter', (event, rawFilter: unknown) => {
    assertTrustedIpcSender(event);
    const domain = getActiveDomain();
    const activeTab = activeTabId ? tabs.get(activeTabId) : undefined;
    const wc = getLiveWebContents(activeTab);
    if (!domain || !wc) {
      return getActiveFilter();
    }
    const patch = (rawFilter && typeof rawFilter === 'object' ? rawFilter : {}) as Partial<ImageFilterProfile>;
    const applyToSameDomainTabs = (filterVal: ImageFilterProfile) => {
      for (const tab of tabs.values()) {
        const tabWc = getLiveWebContents(tab);
        if (!tabWc) continue;
        if (extractDomain(tabWc.getURL()) === domain) {
          enqueueFilterUpdate(tabWc, filterVal);
        }
      }
    };
    if (incognitoActive) {
      const clamped = clampImageFilter(patch);
      incognitoFilters.set(domain, clamped);
      applyToSameDomainTabs(clamped);
      emitWebState();
      return clamped;
    }
    if (!activeProfileId) return getActiveFilter();
    const saved = store.setServiceFilter(activeProfileId, domain, patch);
    applyToSameDomainTabs(saved);
    emitWebState();
    return saved;
  });

  ipcMain.handle('media:apply-filter-all', (event, rawFilter: unknown) => {
    assertTrustedIpcSender(event);
    const patch = (rawFilter && typeof rawFilter === 'object' ? rawFilter : {}) as Partial<ImageFilterProfile>;
    const clamped = clampImageFilter(patch);
    const targets: ManagedTab[] =
      multiViewLayout !== 'single' && lastMultiViewRects.length > 0
        ? lastMultiViewRects
            .map((r) => (r.tabId ? tabs.get(r.tabId) : undefined))
            .filter((t): t is ManagedTab => Boolean(t))
        : Array.from(tabs.values());

    for (const tab of targets) {
      const tabWc = getLiveWebContents(tab);
      if (!tabWc) continue;
      const dom = extractDomain(tabWc.getURL());
      if (dom) {
        if (incognitoActive) {
          incognitoFilters.set(dom, clamped);
        } else if (activeProfileId) {
          store.setServiceFilter(activeProfileId, dom, clamped);
        }
      }
      enqueueFilterUpdate(tabWc, clamped);
    }
    emitWebState();
    return clamped;
  });

  ipcMain.handle('media:control', async (event, action: unknown, value?: unknown) => {
    assertTrustedIpcSender(event);
    const activeTab = activeTabId ? tabs.get(activeTabId) : undefined;
    if (!activeTab || activeTab.view.webContents.isDestroyed()) return false;
    const validActions = new Set<MediaControlAction>([
      'toggle-play',
      'pause',
      'seek-back',
      'seek-forward',
      'toggle-mute',
      'set-volume',
      'set-rate',
    ]);
    if (typeof action !== 'string' || !validActions.has(action as MediaControlAction)) {
      return false;
    }
    return controlMedia(
      activeTab.view.webContents,
      action as MediaControlAction,
      typeof value === 'number' ? value : undefined,
    );
  });

  ipcMain.handle('media:get-stats', async (event) => {
    assertTrustedIpcSender(event);
    const activeTab = activeTabId ? tabs.get(activeTabId) : undefined;
    const mode = store.getSettings().videoDecodeMode;
    if (!activeTab || activeTab.view.webContents.isDestroyed()) {
      return {
        hasVideo: false,
        hasMedia: false,
        paused: true,
        muted: false,
        volume: 1,
        playbackRate: 1,
        width: 0,
        height: 0,
        fps: null,
        suggestedHz: null,
        totalFrames: 0,
        droppedFrames: 0,
        decodeMode: mode,
        currentTime: 0,
        duration: 0,
      };
    }
    return readVideoStats(activeTab.view.webContents, mode);
  });

  ipcMain.handle('media:set-sleep-timer', (event, minutes: unknown) => {
    assertTrustedIpcSender(event);
    return setSleepTimer(typeof minutes === 'number' ? minutes : null);
  });

  ipcMain.handle('gamepad:get-info', (event) => {
    assertTrustedIpcSender(event);
    return (
      gamepad?.getDetectedInfo() ?? {
        connected: false,
        style: isSteamOS() ? 'steamdeck' : 'xbox',
        name: null,
      }
    );
  });

  ipcMain.handle('gamepad:set-capture', (event, enabled: unknown) => {
    assertTrustedIpcSender(event);
    gamepad?.setCaptureMode(Boolean(enabled));
  });

  ipcMain.handle('m3u:get-state', (event) => {
    assertTrustedIpcSender(event);
    return getActiveM3uState();
  });

  ipcMain.handle('m3u:import-file', async (event) => {
    assertTrustedIpcSender(event);
    if (isActiveProfileKids()) {
      return { ok: false, error: 'kids-blocked' };
    }
    if (!incognitoActive && !activeProfileId) {
      return { ok: false, error: 'no-profile' };
    }
    const result = await dialog.showOpenDialog(mainWindow ?? undefined!, {
      title: 'Import M3U playlist',
      properties: ['openFile'],
      filters: [{ name: 'M3U Playlists', extensions: ['m3u', 'm3u8'] }],
    });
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
      const fallbackName = path.basename(filePath, path.extname(filePath)).slice(0, 80) || 'Playlist';
      const channels = parseM3uContent(rawText, fallbackName);
      if (channels.length === 0) {
        return { ok: false, error: 'empty' };
      }
      const state = getActiveM3uState();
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
      saveActiveM3uState(next);
      return { ok: true, playlist, state: next };
    } catch {
      return { ok: false, error: 'import-failed' };
    }
  });

  ipcMain.handle(
    'm3u:import-url',
    async (event, rawUrl: unknown, customName?: unknown) => {
      assertTrustedIpcSender(event);
      if (isActiveProfileKids()) {
        return { ok: false, error: 'kids-blocked' };
      }
      if (!incognitoActive && !activeProfileId) {
        return { ok: false, error: 'no-profile' };
      }
      if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
        return { ok: false, error: 'invalid-url' };
      }
      const checked = validateServiceUrl(rawUrl);
      if (!checked.ok || !checked.url) {
        return { ok: false, error: 'invalid-url' };
      }
      const fetched = await fetchViaActiveSession(checked.url, MAX_M3U_BYTES, 15_000);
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
        const state = getActiveM3uState();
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
        saveActiveM3uState(next);
        return { ok: true, playlist, state: next };
      } catch {
        return { ok: false, error: 'import-failed' };
      }
    },
  );

  ipcMain.handle('m3u:refresh-playlist', async (event, playlistId: unknown) => {
    assertTrustedIpcSender(event);
    if (isActiveProfileKids()) {
      return { ok: false, error: 'kids-blocked' };
    }
    if (typeof playlistId !== 'string') {
      return { ok: false, error: 'invalid' };
    }
    const state = getActiveM3uState();
    const target = state.playlists.find((p) => p.id === playlistId);
    if (!target || target.sourceType !== 'url' || !target.sourceUrl) {
      return { ok: false, error: 'not-refreshable' };
    }
    const fetched = await fetchViaActiveSession(target.sourceUrl, MAX_M3U_BYTES, 15_000);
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
      saveActiveM3uState(next);
      return { ok: true, state: next };
    } catch {
      return { ok: false, error: 'import-failed' };
    }
  });

  ipcMain.handle('m3u:remove-playlist', (event, playlistId: unknown) => {
    assertTrustedIpcSender(event);
    if (isActiveProfileKids()) {
      return { ok: false, state: { playlists: [], favoriteUrls: [] } };
    }
    if (typeof playlistId !== 'string') {
      return { ok: false, state: getActiveM3uState() };
    }
    const state = getActiveM3uState();
    const next: M3uStatePayload = {
      playlists: state.playlists.filter((p) => p.id !== playlistId),
      favoriteUrls: state.favoriteUrls,
    };
    saveActiveM3uState(next);
    return { ok: true, state: next };
  });

  ipcMain.handle(
    'm3u:update-playlist',
    async (event, playlistId: unknown, newName: unknown, newUrl?: unknown) => {
      assertTrustedIpcSender(event);
      if (isActiveProfileKids()) {
        return { ok: false, error: 'kids-blocked' };
      }
      if (typeof playlistId !== 'string') {
        return { ok: false, error: 'invalid' };
      }
      const state = getActiveM3uState();
      const target = state.playlists.find((p) => p.id === playlistId);
      if (!target) {
        return { ok: false, error: 'not-found' };
      }
      const cleanName =
        typeof newName === 'string'
          ? newName.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80)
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
        const fetched = await fetchViaActiveSession(checked.url, MAX_M3U_BYTES, 15_000);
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
          saveActiveM3uState(next);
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
      saveActiveM3uState(next);
      return { ok: true, state: next };
    },
  );

  ipcMain.handle('m3u:toggle-favorite', (event, channelUrl: unknown) => {
    assertTrustedIpcSender(event);
    if (isActiveProfileKids()) {
      return { ok: false, state: { playlists: [], favoriteUrls: [] } };
    }
    if (typeof channelUrl !== 'string') {
      return { ok: false, state: getActiveM3uState() };
    }
    const checked = validateServiceUrl(channelUrl);
    if (!checked.ok || !checked.url) {
      return { ok: false, state: getActiveM3uState() };
    }
    const state = getActiveM3uState();
    const exists = state.favoriteUrls.includes(checked.url);
    const favoriteUrls = exists
      ? state.favoriteUrls.filter((u) => u !== checked.url)
      : [...state.favoriteUrls, checked.url];
    const next: M3uStatePayload = { playlists: state.playlists, favoriteUrls };
    saveActiveM3uState(next);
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
      if (isActiveProfileKids()) {
        return { ok: false, status: 403, url: '', error: 'kids-blocked' };
      }
      if (typeof rawUrl !== 'string') {
        return { ok: false, status: 0, url: '', error: 'invalid-url' };
      }
      const isBinary = responseType === 'arraybuffer';
      const fetched = await fetchViaActiveSession(rawUrl, 32 * 1024 * 1024, 15_000);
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
    m3uPlaying = Boolean(playing);
    updatePowerSaveBlocker();
  });

  ipcMain.handle('m3u:set-active', (event, active: unknown) => {
    assertTrustedIpcSender(event);
    liveTvActive = Boolean(active);
    if (
      !liveTvActive &&
      !localPlayerActive &&
      (pipMode || returnToPipAfterFullscreen) &&
      !webVisible
    ) {
      setPipMode(false);
    }
  });

  ipcMain.handle('m3u:get-filter', (event) => {
    assertTrustedIpcSender(event);
    if (incognitoActive) {
      return incognitoFilters.get('__genetta_m3u__') ?? { ...DEFAULT_IMAGE_FILTER };
    }
    if (!activeProfileId) return { ...DEFAULT_IMAGE_FILTER };
    return store.getServiceFilter(activeProfileId, '__genetta_m3u__');
  });

  ipcMain.handle(
    'm3u:set-filter',
    (event, patch: unknown): ImageFilterProfile => {
      assertTrustedIpcSender(event);
      const raw = (patch && typeof patch === 'object' ? patch : {}) as Partial<ImageFilterProfile>;
      if (incognitoActive) {
        const clamped = clampImageFilter(raw);
        incognitoFilters.set('__genetta_m3u__', clamped);
        return clamped;
      }
      if (!activeProfileId) return clampImageFilter(raw);
      return store.setServiceFilter(activeProfileId, '__genetta_m3u__', raw);
    },
  );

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
    localPlayerPlaying = Boolean(playing);
    updatePowerSaveBlocker();
  });

  ipcMain.handle('local:set-active', (event, active: unknown) => {
    assertTrustedIpcSender(event);
    localPlayerActive = Boolean(active);
    if (
      !localPlayerActive &&
      !liveTvActive &&
      (pipMode || returnToPipAfterFullscreen) &&
      !webVisible
    ) {
      setPipMode(false);
    }
  });

  ipcMain.handle('local:get-filter', (event) => {
    assertTrustedIpcSender(event);
    if (incognitoActive) {
      return incognitoFilters.get('__genetta_local__') ?? { ...DEFAULT_IMAGE_FILTER };
    }
    if (!activeProfileId) return { ...DEFAULT_IMAGE_FILTER };
    return store.getServiceFilter(activeProfileId, '__genetta_local__');
  });

  ipcMain.handle(
    'local:set-filter',
    (event, patch: unknown): ImageFilterProfile => {
      assertTrustedIpcSender(event);
      const raw = (patch && typeof patch === 'object' ? patch : {}) as Partial<ImageFilterProfile>;
      if (incognitoActive) {
        const clamped = clampImageFilter(raw);
        incognitoFilters.set('__genetta_local__', clamped);
        return clamped;
      }
      if (!activeProfileId) return clampImageFilter(raw);
      return store.setServiceFilter(activeProfileId, '__genetta_local__', raw);
    },
  );

  ipcMain.handle('local:probe-media', async (event, token: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof token !== 'string' || !token) {
      return {
        ffprobeAvailable: false,
        audioTracks: [],
        subtitleTracks: [],
        parsedQuery: { query: '', isEpisode: false },
      };
    }
    const filePath = resolveLocalMediaToken(token);
    const parsedQuery = filePath
      ? parseMediaFilename(path.basename(filePath))
      : { query: '', isEpisode: false };
    const probe = await probeLocalMediaTracks(token);
    return { ...probe, parsedQuery };
  });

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
    const apiKey = store.getSettings().openSubtitlesApiKey;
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
    const apiKey = store.getSettings().openSubtitlesApiKey;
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
          await applyPreset({ brightness: 0.98, contrast: 1.12, saturate: 1.08, sharpness: 0.25, gamma: 1.06, warmth: 0.16, fitMode: 'contain' });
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
          `document.querySelector('.livetv-back-btn')?.click();`,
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
