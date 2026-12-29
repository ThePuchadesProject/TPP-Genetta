interface DiagEnv {
  versions: { electron: string; chrome: string; node: string };
  rendererMode: string;
  mesaLoaderDriverOverride: string | null;
  userAgent: string;
  widevineStatus: { state?: string; detail?: Record<string, unknown>; message?: string };
  gpuFeatureStatus: Record<string, string>;
  localTestUrl: string | null;
  currentUrl: string;
  filters: { brightness: number; contrast: number; saturation: number; sharpness: number };
  drawerOpen: boolean;
}

interface DiagStats {
  available: boolean;
  reason?: string;
  widevineEme?: string;
  video?: {
    found: boolean;
    videoWidth?: number;
    videoHeight?: number;
    currentTime?: number;
    duration?: number | null;
    paused?: boolean;
    playbackRate?: number;
    totalVideoFrames?: number | null;
    droppedVideoFrames?: number | null;
    corruptedVideoFrames?: number | null;
  };
}

interface GenettaDiagApi {
  navigate: (url: string) => Promise<{ ok: boolean; error?: string }>;
  navAction: (action: 'back' | 'forward' | 'reload') => Promise<{ ok: boolean }>;
  getEnv: () => Promise<DiagEnv>;
  getStats: () => Promise<DiagStats>;
  setFilters: (f: {
    brightness: number;
    contrast: number;
    saturation: number;
    sharpness: number;
  }) => Promise<void>;
  setDrawer: (open: boolean) => Promise<boolean>;
  exportLog: () => Promise<{ ok: boolean; path?: string }>;
  onUrlChanged: (cb: (url: string) => void) => () => void;
}

const api = (window as unknown as { genettaDiag: GenettaDiagApi }).genettaDiag;

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

let localTestUrl: string | null = null;
let drawerOpen = true;
let lastFrames: number | null = null;
let lastTimestamp: number | null = null;

async function navigateTo(url: string): Promise<void> {
  const res = await api.navigate(url);
  if (!res.ok) {
    el('msg-area').textContent = res.error ?? 'Error de navegación';
  } else {
    el('msg-area').textContent = '';
  }
}

async function sendFilters(): Promise<void> {
  const b = Number(el<HTMLInputElement>('f-brightness').value);
  const c = Number(el<HTMLInputElement>('f-contrast').value);
  const s = Number(el<HTMLInputElement>('f-saturation').value);
  const sh = Number(el<HTMLInputElement>('f-sharpness').value);
  el('v-brightness').textContent = b.toFixed(2);
  el('v-contrast').textContent = c.toFixed(2);
  el('v-saturation').textContent = s.toFixed(2);
  el('v-sharpness').textContent = sh.toFixed(2);
  await api.setFilters({ brightness: b, contrast: c, saturation: s, sharpness: sh });
}

function summarizeWidevine(status: DiagEnv['widevineStatus']): string {
  if (!status) return '—';
  if (status.state === 'ready' && status.detail) {
    const keys = Object.keys(status.detail);
    if (keys.length === 0) return 'ready (sin detalle)';
    const first = status.detail[keys[0]] as { version?: string; status?: string } | undefined;
    if (first && typeof first === 'object') {
      return `${first.status ?? 'ready'} ${first.version ?? ''}`.trim();
    }
    return 'ready';
  }
  return status.message ? `${status.state}: ${status.message}` : String(status.state ?? 'unknown');
}

async function init(): Promise<void> {
  const env = await api.getEnv();
  localTestUrl = env.localTestUrl;
  drawerOpen = env.drawerOpen;

  el<HTMLInputElement>('url-input').value = env.currentUrl || localTestUrl || '';
  el('env-renderer').textContent = env.mesaLoaderDriverOverride
    ? `${env.rendererMode} (${env.mesaLoaderDriverOverride})`
    : env.rendererMode;
  el('env-versions').textContent = `E ${env.versions.electron} / C ${env.versions.chrome}`;
  el('env-widevine').textContent = summarizeWidevine(env.widevineStatus);
  el('gpu-decode').textContent = env.gpuFeatureStatus.video_decode ?? '—';
  el('gpu-vulkan').textContent = env.gpuFeatureStatus.vulkan ?? '—';
  el('gpu-webgl').textContent = env.gpuFeatureStatus.webgl ?? '—';

  api.onUrlChanged((url) => {
    el<HTMLInputElement>('url-input').value = url;
    lastFrames = null;
    lastTimestamp = null;
  });

  el('btn-back').addEventListener('click', () => api.navAction('back'));
  el('btn-fwd').addEventListener('click', () => api.navAction('forward'));
  el('btn-reload').addEventListener('click', () => api.navAction('reload'));

  const submitUrl = () => {
    const val = el<HTMLInputElement>('url-input').value.trim();
    if (val) navigateTo(val);
  };
  el('btn-go').addEventListener('click', submitUrl);
  el<HTMLInputElement>('url-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitUrl();
  });

  el('btn-drawer').addEventListener('click', async () => {
    drawerOpen = await api.setDrawer(!drawerOpen);
    el('drawer').classList.toggle('closed', !drawerOpen);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-url]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-url');
      if (target) navigateTo(target);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-quick="local"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (localTestUrl) navigateTo(localTestUrl);
    });
  });

  ['f-brightness', 'f-contrast', 'f-saturation', 'f-sharpness'].forEach((id) => {
    el<HTMLInputElement>(id).addEventListener('input', () => {
      sendFilters().catch(() => {});
    });
  });

  el('btn-reset-filters').addEventListener('click', () => {
    el<HTMLInputElement>('f-brightness').value = '1';
    el<HTMLInputElement>('f-contrast').value = '1';
    el<HTMLInputElement>('f-saturation').value = '1';
    el<HTMLInputElement>('f-sharpness').value = '0';
    sendFilters().catch(() => {});
  });

  el('btn-export').addEventListener('click', async () => {
    const res = await api.exportLog();
    if (res.ok && res.path) {
      el('msg-area').textContent = `Exportado: ${res.path}`;
    } else {
      el('msg-area').textContent = 'Error al exportar JSON';
    }
  });

  setInterval(async () => {
    try {
      const stats = await api.getStats();
      if (!stats.available || !stats.video || !stats.video.found) {
        el('stat-res').textContent = '—';
        el('stat-fps').textContent = '—';
        el('stat-frames').textContent = '—';
        el('stat-state').textContent = stats.available ? 'Sin <video>' : (stats.reason ?? '—');
        el('stat-eme').textContent = stats.widevineEme ?? '—';
        lastFrames = null;
        lastTimestamp = null;
        return;
      }
      const v = stats.video;
      const now = performance.now();
      let fpsStr = '—';
      if (typeof v.totalVideoFrames === 'number') {
        if (lastFrames !== null && lastTimestamp !== null && now > lastTimestamp) {
          const df = v.totalVideoFrames - lastFrames;
          const dt = (now - lastTimestamp) / 1000;
          if (df >= 0 && dt > 0) fpsStr = (df / dt).toFixed(1);
        }
        lastFrames = v.totalVideoFrames;
        lastTimestamp = now;
      }
      el('stat-res').textContent = `${v.videoWidth ?? 0} × ${v.videoHeight ?? 0}`;
      el('stat-fps').textContent = fpsStr;
      el('stat-frames').textContent = `${v.totalVideoFrames ?? '—'} / ${v.droppedVideoFrames ?? '—'} / ${v.corruptedVideoFrames ?? '—'}`;
      el('stat-state').textContent = v.paused ? 'Pausado' : `Reproduciendo (${v.playbackRate ?? 1}x)`;
      el('stat-eme').textContent = stats.widevineEme ?? '—';
    } catch {
      // Ignore transient polling errors during page transitions
    }
  }, 1000);
}

init().catch((err) => {
  el('msg-area').textContent = String(err);
});
