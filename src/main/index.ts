import { app, BrowserWindow, WebContentsView, components, ipcMain, session } from 'electron';
import fs from 'fs';
import path from 'path';
import { startLocalTestServer, LocalTestServer } from './local-server.js';

type RendererMode = 'default' | 'angle-vulkan' | 'zink';

interface FilterState {
  brightness: number;
  contrast: number;
  saturation: number;
  sharpness: number;
}

const TOP_BAR_HEIGHT = 84;
const DRAWER_WIDTH = 360;
const PARTITION = 'persist:phase0';

const rawMode = (process.env.GENETTA_RENDERER ?? 'default').toLowerCase();
const rendererMode: RendererMode =
  rawMode === 'angle-vulkan' || rawMode === 'zink' ? rawMode : 'default';
const ozonePlatform = (process.env.GENETTA_OZONE ?? 'auto').toLowerCase();

if (ozonePlatform === 'x11') {
  app.commandLine.appendSwitch('ozone-platform', 'x11');
}

const enableFeatures: string[] = [];
if (process.env.GENETTA_VAAPI !== '0') {
  app.commandLine.appendSwitch('ignore-gpu-blocklist');
  // Omit AcceleratedVideoDecodeLinuxZeroCopyGL: causes transient out-of-order/flickering
  // frames and GBM buffer errors on AMD Van Gogh (Steam Deck) with VA-API on Wayland.
  enableFeatures.push(
    'AcceleratedVideoDecodeLinuxGL',
    'VaapiIgnoreDriverChecks',
  );
}
if (rendererMode === 'angle-vulkan') {
  app.commandLine.appendSwitch('use-angle', 'vulkan');
  enableFeatures.push('Vulkan', 'DefaultANGLEVulkan', 'VulkanFromANGLE');
}
if (enableFeatures.length > 0) {
  app.commandLine.appendSwitch('enable-features', enableFeatures.join(','));
}

let mainWindow: BrowserWindow | null = null;
let webView: WebContentsView | null = null;
let localServer: LocalTestServer | null = null;
let drawerOpen = true;
let filterCssKey: string | null = null;
let isApplyingFilters = false;
let pendingFilters: FilterState | null = null;
let currentFilters: FilterState = { brightness: 1, contrast: 1, saturation: 1, sharpness: 0 };
let honestUserAgent = '';
let widevineStatus: unknown = { state: 'unknown' };

function buildHonestUserAgent(defaultUA: string): string {
  return defaultUA
    .replace(/\s*Electron\/[^\s]+/gi, '')
    .replace(/\s*tpp-genetta\/[^\s]+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isAllowedUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (trimmed === 'chrome://gpu' || trimmed === 'chrome://media-internals') {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function stripUrlQuery(rawUrl: string): string {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return `${parsed.origin}${parsed.pathname}`;
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

function clampFilter(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return 1;
  return Math.min(2.0, Math.max(0.2, num));
}

function clampSharpness(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(1.0, Math.max(0, num));
}

function updateWebViewBounds(): void {
  if (!mainWindow || !webView) return;
  const [width, height] = mainWindow.getContentSize();
  const drawerW = drawerOpen ? Math.min(DRAWER_WIDTH, Math.max(0, width - 200)) : 0;
  webView.setBounds({
    x: 0,
    y: TOP_BAR_HEIGHT,
    width: Math.max(0, width - drawerW),
    height: Math.max(0, height - TOP_BAR_HEIGHT),
  });
}

async function syncSvgSharpenFilter(sharpness: number): Promise<void> {
  if (!webView || webView.webContents.isDestroyed()) return;
  const wc = webView.webContents;
  if (wc.getURL().startsWith('chrome://')) return;

  const k = Number((sharpness * 0.6).toFixed(4));
  const center = Number((1 + 4 * k).toFixed(4));
  const matrix = `0 ${-k} 0 ${-k} ${center} ${-k} 0 ${-k} 0`;

  const script =
    sharpness <= 0
      ? `(() => { const el = document.getElementById('genetta-svg-filters'); if (el) el.remove(); })()`
      : `(() => {
          const ns = 'http://www.w3.org/2000/svg';
          let svg = document.getElementById('genetta-svg-filters');
          if (!svg) {
            svg = document.createElementNS(ns, 'svg');
            svg.setAttribute('id', 'genetta-svg-filters');
            svg.setAttribute('aria-hidden', 'true');
            svg.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;opacity:0;';
            const filter = document.createElementNS(ns, 'filter');
            filter.setAttribute('id', 'genetta-sharpen');
            filter.setAttribute('color-interpolation-filters', 'sRGB');
            const conv = document.createElementNS(ns, 'feConvolveMatrix');
            conv.setAttribute('order', '3');
            conv.setAttribute('preserveAlpha', 'true');
            conv.setAttribute('kernelMatrix', ${JSON.stringify(matrix)});
            filter.appendChild(conv);
            svg.appendChild(filter);
            document.documentElement.appendChild(svg);
          } else {
            const conv = svg.querySelector('feConvolveMatrix');
            if (conv) conv.setAttribute('kernelMatrix', ${JSON.stringify(matrix)});
          }
        })()`;

  try {
    await wc.executeJavaScript(script, true);
  } catch {
    // Ignore errors on restricted/transitioning pages
  }
}

async function applyFiltersOnce(filters: FilterState): Promise<void> {
  if (!webView || webView.webContents.isDestroyed()) return;
  const wc = webView.webContents;
  if (wc.getURL().startsWith('chrome://')) {
    filterCssKey = null;
    return;
  }

  await syncSvgSharpenFilter(filters.sharpness);

  if (filterCssKey) {
    try {
      await wc.removeInsertedCSS(filterCssKey);
    } catch {
      // Previous page may already have been replaced
    }
    filterCssKey = null;
  }

  const isNeutral =
    filters.brightness === 1 &&
    filters.contrast === 1 &&
    filters.saturation === 1 &&
    filters.sharpness === 0;
  if (isNeutral) return;

  const parts = [
    `brightness(${filters.brightness.toFixed(2)})`,
    `contrast(${filters.contrast.toFixed(2)})`,
    `saturate(${filters.saturation.toFixed(2)})`,
  ];
  if (filters.sharpness > 0) {
    parts.push('url(#genetta-sharpen)');
  }
  const css = `video { filter: ${parts.join(' ')} !important; }`;
  try {
    filterCssKey = await wc.insertCSS(css);
  } catch {
    filterCssKey = null;
  }
}

async function applyFiltersToView(filters: FilterState): Promise<void> {
  if (isApplyingFilters) {
    pendingFilters = { ...filters };
    return;
  }
  isApplyingFilters = true;
  let next: FilterState | null = { ...filters };
  try {
    while (next) {
      pendingFilters = null;
      await applyFiltersOnce(next);
      next = pendingFilters;
    }
  } finally {
    isApplyingFilters = false;
  }
}

async function collectVideoStats(): Promise<Record<string, unknown>> {
  if (!webView || webView.webContents.isDestroyed()) {
    return { available: false, reason: 'no-view' };
  }
  const url = webView.webContents.getURL();
  if (url.startsWith('chrome://')) {
    return { available: false, reason: 'internal-page', url };
  }

  const script = `(() => {
    const videos = Array.from(document.querySelectorAll('video'));
    let best = null;
    let bestArea = -1;
    for (const v of videos) {
      const rect = v.getBoundingClientRect();
      const area = rect.width * rect.height;
      if (area > bestArea) {
        best = v;
        bestArea = area;
      }
    }
    const videoInfo = best ? (() => {
      const q = typeof best.getVideoPlaybackQuality === 'function'
        ? best.getVideoPlaybackQuality()
        : null;
      return {
        found: true,
        videoCount: videos.length,
        videoWidth: best.videoWidth,
        videoHeight: best.videoHeight,
        currentTime: Number(best.currentTime.toFixed(2)),
        duration: Number.isFinite(best.duration) ? Number(best.duration.toFixed(2)) : null,
        playbackRate: best.playbackRate,
        paused: best.paused,
        readyState: best.readyState,
        currentSrc: best.currentSrc ? best.currentSrc.slice(0, 120) : '',
        totalVideoFrames: q ? q.totalVideoFrames : null,
        droppedVideoFrames: q ? q.droppedVideoFrames : null,
        corruptedVideoFrames: q ? q.corruptedVideoFrames : null,
      };
    })() : { found: false, videoCount: 0 };

    if (!navigator.requestMediaKeySystemAccess) {
      return Promise.resolve({ available: true, url: location.href, video: videoInfo, widevineEme: 'unsupported' });
    }
    return navigator.requestMediaKeySystemAccess('com.widevine.alpha', [{
      initDataTypes: ['cenc'],
      videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }],
      audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }],
    }])
      .then(() => ({ available: true, url: location.href, video: videoInfo, widevineEme: 'ok' }))
      .catch((err) => ({ available: true, url: location.href, video: videoInfo, widevineEme: 'error: ' + (err && err.message ? err.message : String(err)) }));
  })()`;

  try {
    return (await webView.webContents.executeJavaScript(script, true)) as Record<string, unknown>;
  } catch (err) {
    return {
      available: false,
      reason: err instanceof Error ? err.message : String(err),
      url,
    };
  }
}

async function initWidevine(): Promise<void> {
  try {
    await components.whenReady();
    widevineStatus = { state: 'ready', detail: components.status() };
  } catch (err) {
    widevineStatus = {
      state: 'error',
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('diag:navigate', (_event, rawUrl: unknown) => {
    if (typeof rawUrl !== 'string' || !isAllowedUrl(rawUrl)) {
      return { ok: false, error: 'URL no permitida (solo https://, localhost o chrome://gpu|media-internals)' };
    }
    if (!webView || webView.webContents.isDestroyed()) {
      return { ok: false, error: 'Vista no disponible' };
    }
    filterCssKey = null;
    webView.webContents.loadURL(rawUrl.trim()).catch(() => {});
    return { ok: true };
  });

  ipcMain.handle('diag:nav-action', (_event, action: unknown) => {
    if (!webView || webView.webContents.isDestroyed()) return { ok: false };
    const wc = webView.webContents;
    if (action === 'back' && wc.navigationHistory.canGoBack()) {
      wc.navigationHistory.goBack();
    } else if (action === 'forward' && wc.navigationHistory.canGoForward()) {
      wc.navigationHistory.goForward();
    } else if (action === 'reload') {
      wc.reload();
    } else {
      return { ok: false };
    }
    return { ok: true };
  });

  ipcMain.handle('diag:get-env', () => ({
    versions: {
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
    },
    rendererMode,
    ozonePlatform,
    mesaLoaderDriverOverride: process.env.MESA_LOADER_DRIVER_OVERRIDE ?? null,
    userAgent: honestUserAgent,
    widevineStatus,
    gpuFeatureStatus: app.getGPUFeatureStatus(),
    localTestUrl: localServer?.url ?? null,
    currentUrl: webView && !webView.webContents.isDestroyed() ? webView.webContents.getURL() : '',
    filters: currentFilters,
    drawerOpen,
  }));

  ipcMain.handle('diag:get-stats', async () => collectVideoStats());

  ipcMain.handle('diag:set-filters', async (_event, payload: unknown) => {
    const obj = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
    currentFilters = {
      brightness: clampFilter(obj.brightness),
      contrast: clampFilter(obj.contrast),
      saturation: clampFilter(obj.saturation),
      sharpness: clampSharpness(obj.sharpness),
    };
    await applyFiltersToView(currentFilters);
    return currentFilters;
  });

  ipcMain.handle('diag:set-drawer', (_event, open: unknown) => {
    drawerOpen = Boolean(open);
    updateWebViewBounds();
    return drawerOpen;
  });

  ipcMain.handle('diag:export-log', async () => {
    const logDir = process.env.GENETTA_LOG_DIR ?? path.resolve(app.getAppPath(), 'logs');
    fs.mkdirSync(logDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outPath = path.join(logDir, `diag-${stamp}.json`);
    const stats = await collectVideoStats();
    if (typeof stats.url === 'string') {
      stats.url = stripUrlQuery(stats.url);
    }
    const rawCurrentUrl =
      webView && !webView.webContents.isDestroyed() ? webView.webContents.getURL() : '';
    const snapshot = {
      timestamp: new Date().toISOString(),
      versions: {
        electron: process.versions.electron,
        chrome: process.versions.chrome,
        node: process.versions.node,
      },
      rendererMode,
      ozonePlatform,
      mesaLoaderDriverOverride: process.env.MESA_LOADER_DRIVER_OVERRIDE ?? null,
      vaapiDisabled: process.env.GENETTA_VAAPI === '0',
      userAgent: honestUserAgent,
      widevineStatus,
      gpuFeatureStatus: app.getGPUFeatureStatus(),
      currentUrl: stripUrlQuery(rawCurrentUrl),
      filters: currentFilters,
      stats,
    };
    fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2), 'utf-8');
    return { ok: true, path: outPath };
  });
}

async function createAppWindow(): Promise<void> {
  const videosDir = path.resolve(app.getAppPath(), 'logs', 'test-videos');
  localServer = await startLocalTestServer(videosDir);

  const contentSession = session.fromPartition(PARTITION);
  honestUserAgent = buildHonestUserAgent(contentSession.getUserAgent());
  contentSession.setUserAgent(honestUserAgent);

  contentSession.setPermissionRequestHandler((_wc, permission, callback) => {
    if (permission === 'mediaKeySystem' || permission === 'fullscreen') {
      callback(true);
      return;
    }
    callback(false);
  });

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    backgroundColor: '#10131A',
    title: 'TPP Genetta — Phase 0 Diagnostics',
    webPreferences: {
      preload: path.join(__dirname, '../preload/diag-preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  webView = new WebContentsView({
    webPreferences: {
      partition: PARTITION,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  mainWindow.contentView.addChildView(webView);
  updateWebViewBounds();

  mainWindow.on('resize', updateWebViewBounds);

  const wc = webView.webContents;
  const emitUrl = (url: string) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('diag:url-changed', url);
    }
  };
  wc.on('did-navigate', (_e, url) => {
    filterCssKey = null;
    emitUrl(url);
    applyFiltersToView(currentFilters).catch(() => {});
  });
  wc.on('dom-ready', () => {
    applyFiltersToView(currentFilters).catch(() => {});
  });
  wc.on('did-navigate-in-page', (_e, url) => {
    emitUrl(url);
  });
  wc.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      wc.loadURL(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  registerIpcHandlers();

  await mainWindow.loadFile(path.join(__dirname, '../diag/index.html'));

  const initialUrl =
    process.env.GENETTA_URL && isAllowedUrl(process.env.GENETTA_URL)
      ? process.env.GENETTA_URL
      : localServer.url;
  await wc.loadURL(initialUrl).catch(() => {});
}

app.whenReady().then(async () => {
  await initWidevine();

  const defaultSession = session.defaultSession;
  honestUserAgent = buildHonestUserAgent(defaultSession.getUserAgent());

  if (process.env.GENETTA_SMOKE === '1') {
    const report = {
      smoke: true,
      versions: {
        electron: process.versions.electron,
        chrome: process.versions.chrome,
        node: process.versions.node,
      },
      rendererMode,
      ozonePlatform,
      mesaLoaderDriverOverride: process.env.MESA_LOADER_DRIVER_OVERRIDE ?? null,
      vaapiDisabled: process.env.GENETTA_VAAPI === '0',
      userAgent: honestUserAgent,
      widevineStatus,
      gpuFeatureStatus: app.getGPUFeatureStatus(),
    };
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    app.exit(0);
    return;
  }

  await createAppWindow();
});

app.on('window-all-closed', () => {
  if (localServer) {
    localServer.close().catch(() => {});
  }
  app.quit();
});
