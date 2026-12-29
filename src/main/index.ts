import {
  app,
  BrowserWindow,
  WebContentsView,
  components,
  ipcMain,
  session,
} from 'electron';
import fs from 'fs';
import path from 'path';
import type {
  AppSettings,
  AppStatePayload,
  CreateProfileInput,
  ServiceShortcut,
  WebStatePayload,
  WidevineStatusInfo,
} from '../shared/types.js';
import { isHostAllowedForKids, extractDomain, validateServiceUrl } from './security.js';
import { GenettaStore, readVideoDecodeModeSync } from './store.js';

const WEB_BAR_HEIGHT = 56;
const STEAM_ADD_BIN = '/usr/bin/steamos-add-to-steam';

const videoDecodeMode = readVideoDecodeModeSync(app.getPath('userData'));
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
let webView: WebContentsView | null = null;
let webViewProfileId: string | null = null;
let activeProfileId: string | null = null;
let webVisible = false;
let webBarVisible = true;
let webWarning: 'http' | null = null;
let honestUserAgent = '';
let widevineStatus: WidevineStatusInfo = { state: 'unknown' };

function buildHonestUserAgent(defaultUA: string): string {
  return defaultUA
    .replace(/\s*Electron\/[^\s]+/gi, '')
    .replace(/\s*tpp-genetta\/[^\s]+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function summarizeWidevine(raw: Record<string, { status?: string; version?: string }>): WidevineStatusInfo {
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

function isSteamOS(): boolean {
  return fs.existsSync(STEAM_ADD_BIN);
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
  };
}

function getWebState(): WebStatePayload {
  if (!webView || webView.webContents.isDestroyed()) {
    return {
      visible: false,
      url: '',
      title: '',
      isHttps: true,
      isLoading: false,
      canGoBack: false,
      canGoForward: false,
      barVisible: webBarVisible,
      isFullscreen: mainWindow ? mainWindow.isFullScreen() : false,
      warning: null,
    };
  }
  const wc = webView.webContents;
  const url = wc.getURL();
  return {
    visible: webVisible,
    url,
    title: wc.getTitle(),
    isHttps: url.startsWith('https://') || url === '',
    isLoading: wc.isLoading(),
    canGoBack: wc.navigationHistory.canGoBack(),
    canGoForward: wc.navigationHistory.canGoForward(),
    barVisible: webBarVisible,
    isFullscreen: mainWindow ? mainWindow.isFullScreen() : false,
    warning: url.startsWith('http://') ? 'http' : webWarning,
  };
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

function updateWebViewBounds(): void {
  if (!mainWindow || !webView || webView.webContents.isDestroyed()) return;
  if (!webVisible) {
    webView.setBounds({ x: 0, y: 0, width: 0, height: 0 });
    return;
  }
  const [width, height] = mainWindow.getContentSize();
  const topOffset = webBarVisible ? WEB_BAR_HEIGHT : 0;
  webView.setBounds({
    x: 0,
    y: topOffset,
    width: Math.max(0, width),
    height: Math.max(0, height - topOffset),
  });
}

function destroyWebView(): void {
  if (mainWindow && webView) {
    try {
      mainWindow.contentView.removeChildView(webView);
    } catch {
      // Already detached
    }
  }
  if (webView && !webView.webContents.isDestroyed()) {
    webView.webContents.close();
  }
  webView = null;
  webViewProfileId = null;
  webVisible = false;
  webWarning = null;
}

function ensureWebViewForProfile(profileId: string): WebContentsView {
  if (webView && !webView.webContents.isDestroyed() && webViewProfileId === profileId) {
    return webView;
  }

  destroyWebView();

  const partition = `persist:profile-${profileId}`;
  const contentSession = session.fromPartition(partition);
  const ua = buildHonestUserAgent(contentSession.getUserAgent());
  honestUserAgent = ua;
  contentSession.setUserAgent(ua);
  contentSession.setPermissionRequestHandler((_wc, permission, callback) => {
    if (permission === 'mediaKeySystem' || permission === 'fullscreen') {
      callback(true);
      return;
    }
    callback(false);
  });

  const view = new WebContentsView({
    webPreferences: {
      partition,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  const wc = view.webContents;

  const checkAllowed = (targetUrl: string): boolean => {
    const profile = store.getRawProfile(profileId);
    if (!profile || !profile.isKids) return true;
    return isHostAllowedForKids(targetUrl, profile.allowedDomains);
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

  wc.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      if (!checkAllowed(url)) {
        emitBlockedKids(url);
        return { action: 'deny' };
      }
      wc.loadURL(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  wc.on('did-navigate', () => emitWebState());
  wc.on('did-navigate-in-page', () => emitWebState());
  wc.on('did-start-loading', () => emitWebState());
  wc.on('did-stop-loading', () => emitWebState());
  wc.on('page-title-updated', () => emitWebState());
  wc.on('enter-html-full-screen', () => {
    webBarVisible = false;
    updateWebViewBounds();
    emitWebState();
  });
  wc.on('leave-html-full-screen', () => {
    webBarVisible = true;
    updateWebViewBounds();
    emitWebState();
  });
  wc.on('before-input-event', (_event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape' && webVisible && !webBarVisible) {
      webBarVisible = true;
      updateWebViewBounds();
      emitWebState();
    }
  });

  if (mainWindow) {
    mainWindow.contentView.addChildView(view);
  }
  webView = view;
  webViewProfileId = profileId;
  return view;
}

function registerIpcHandlers(): void {
  ipcMain.handle('app:get-state', () => buildAppState());

  ipcMain.handle('settings:update', (_event, patch: unknown) => {
    const obj = (patch && typeof patch === 'object' ? patch : {}) as Partial<AppSettings>;
    return store.updateSettings(obj);
  });

  ipcMain.handle('profile:create', (_event, input: unknown) => {
    const payload = (input && typeof input === 'object' ? input : {}) as CreateProfileInput;
    const summary = store.createProfile(payload);
    activeProfileId = summary.id;
    return { profile: summary, state: buildAppState() };
  });

  ipcMain.handle('profile:verify-pin', (_event, profileId: unknown, pin: unknown) => {
    if (typeof profileId !== 'string' || typeof pin !== 'string') return false;
    return store.verifyProfilePin(profileId, pin);
  });

  ipcMain.handle('profile:select', (_event, profileId: unknown, pin: unknown) => {
    if (profileId === null) {
      destroyWebView();
      activeProfileId = null;
      emitWebState();
      return { ok: true, state: buildAppState() };
    }
    if (typeof profileId !== 'string') return { ok: false, error: 'invalid' };
    const profile = store.getRawProfile(profileId);
    if (!profile) return { ok: false, error: 'not-found' };
    if (profile.pinHash && profile.pinSalt) {
      const candidate = typeof pin === 'string' ? pin : '';
      if (!store.verifyProfilePin(profileId, candidate)) {
        return { ok: false, error: 'wrong-pin' };
      }
    }
    if (activeProfileId !== profileId) {
      destroyWebView();
      activeProfileId = profileId;
      emitWebState();
    }
    return { ok: true, state: buildAppState() };
  });

  ipcMain.handle('profile:delete', (_event, profileId: unknown) => {
    if (typeof profileId !== 'string') return { ok: false };
    const removed = store.deleteProfile(profileId);
    if (removed && activeProfileId === profileId) {
      destroyWebView();
      activeProfileId = null;
      emitWebState();
    }
    return { ok: removed, state: buildAppState() };
  });

  ipcMain.handle('profile:update-shortcuts', (_event, profileId: unknown, shortcuts: unknown) => {
    if (typeof profileId !== 'string' || !Array.isArray(shortcuts)) return null;
    const updated = store.updateShortcuts(profileId, shortcuts as ServiceShortcut[]);
    return updated;
  });

  ipcMain.handle('web:open', (_event, rawUrl: unknown) => {
    if (!activeProfileId) return { ok: false, error: 'no-profile' };
    if (typeof rawUrl !== 'string') return { ok: false, error: 'invalid' };
    const checked = validateServiceUrl(rawUrl);
    if (!checked.ok || !checked.url) return { ok: false, error: checked.error ?? 'invalid' };

    const profile = store.getRawProfile(activeProfileId);
    if (profile?.isKids && !isHostAllowedForKids(checked.url, profile.allowedDomains)) {
      emitBlockedKids(checked.url);
      return { ok: false, error: 'kids-blocked' };
    }

    const view = ensureWebViewForProfile(activeProfileId);
    webWarning = checked.isHttps ? null : 'http';
    webVisible = true;
    webBarVisible = true;
    updateWebViewBounds();
    view.webContents.loadURL(checked.url).catch(() => {});
    emitWebState();
    return { ok: true, isHttps: checked.isHttps };
  });

  ipcMain.handle('web:close', () => {
    webVisible = false;
    webBarVisible = true;
    updateWebViewBounds();
    emitWebState();
    return { ok: true };
  });

  ipcMain.handle('web:nav', (_event, action: unknown, url?: unknown) => {
    if (!webView || webView.webContents.isDestroyed()) return { ok: false };
    const wc = webView.webContents;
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
    if (action === 'go' && typeof url === 'string' && activeProfileId) {
      const checked = validateServiceUrl(url);
      if (!checked.ok || !checked.url) return { ok: false, error: checked.error ?? 'invalid' };
      const profile = store.getRawProfile(activeProfileId);
      if (profile?.isKids && !isHostAllowedForKids(checked.url, profile.allowedDomains)) {
        emitBlockedKids(checked.url);
        return { ok: false, error: 'kids-blocked' };
      }
      webWarning = checked.isHttps ? null : 'http';
      wc.loadURL(checked.url).catch(() => {});
      emitWebState();
      return { ok: true, isHttps: checked.isHttps };
    }
    return { ok: false };
  });

  ipcMain.handle('web:set-bar-visible', (_event, visible: unknown) => {
    webBarVisible = Boolean(visible);
    updateWebViewBounds();
    emitWebState();
    return webBarVisible;
  });

  ipcMain.handle('window:toggle-fullscreen', () => {
    if (!mainWindow) return false;
    const next = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(next);
    emitWebState();
    return next;
  });
}

async function createMainWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#10131A',
    title: 'TPP Genetta',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on('resize', updateWebViewBounds);
  mainWindow.on('enter-full-screen', () => {
    updateWebViewBounds();
    emitWebState();
  });
  mainWindow.on('leave-full-screen', () => {
    updateWebViewBounds();
    emitWebState();
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  registerIpcHandlers();

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    await mainWindow.loadURL(devUrl);
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }
}

app.whenReady().then(async () => {
  store = new GenettaStore(app.getPath('userData'));
  honestUserAgent = buildHonestUserAgent(session.defaultSession.getUserAgent());
  await initWidevine();

  const profiles = store.getProfileSummaries();
  if (profiles.length === 1 && !profiles[0].hasPin) {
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
    };
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    app.exit(0);
    return;
  }

  await createMainWindow();
});

app.on('window-all-closed', () => {
  destroyWebView();
  app.quit();
});
