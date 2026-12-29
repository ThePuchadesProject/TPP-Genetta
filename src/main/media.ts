import type { WebContents } from 'electron';
import type {
  ImageFilterProfile,
  MediaControlAction,
  VideoDecodeMode,
  VideoStatsPayload,
} from '../shared/types.js';

interface FilterQueueState {
  running: boolean;
  pending: ImageFilterProfile | null;
  cssKey: string | null;
}

interface FpsSample {
  time: number;
  frames: number;
}

const filterStates = new WeakMap<WebContents, FilterQueueState>();
const fpsSamples = new WeakMap<WebContents, FpsSample>();

function getFilterState(wc: WebContents): FilterQueueState {
  let state = filterStates.get(wc);
  if (!state) {
    state = { running: false, pending: null, cssKey: null };
    filterStates.set(wc, state);
  }
  return state;
}

async function applyFilterNow(
  wc: WebContents,
  state: FilterQueueState,
  filter: ImageFilterProfile,
): Promise<void> {
  if (wc.isDestroyed()) return;

  if (state.cssKey) {
    try {
      await wc.removeInsertedCSS(state.cssKey);
    } catch {
      // Ignore if page navigated away
    }
    state.cssKey = null;
  }

  const isDefault =
    Math.abs(filter.brightness - 1) < 0.005 &&
    Math.abs(filter.contrast - 1) < 0.005 &&
    Math.abs(filter.saturate - 1) < 0.005 &&
    filter.sharpness < 0.005;

  if (isDefault) {
    await wc
      .executeJavaScript(
        `(() => { const el = document.getElementById('__genetta_filter_svg'); if (el) el.remove(); })()`,
        true,
      )
      .catch(() => {});
    return;
  }

  const useSharp = filter.sharpness > 0.005;
  if (useSharp) {
    const s = Number((filter.sharpness * 0.65).toFixed(4));
    const center = Number((1 + 4 * s).toFixed(4));
    const neg = Number((-s).toFixed(4));
    const matrix = `0 ${neg} 0 ${neg} ${center} ${neg} 0 ${neg} 0`;
    const svgScript = `(() => {
      let svg = document.getElementById('__genetta_filter_svg');
      if (!svg) {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.id = '__genetta_filter_svg';
        svg.setAttribute('width', '0');
        svg.setAttribute('height', '0');
        svg.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:0;height:0;pointer-events:none;';
        svg.innerHTML = '<defs><filter id="__genetta_sharpen"><feConvolveMatrix order="3" kernelMatrix="0 0 0 0 1 0 0 0 0" preserveAlpha="true"/></filter></defs>';
        document.documentElement.appendChild(svg);
      }
      const mat = svg.querySelector('feConvolveMatrix');
      if (mat) mat.setAttribute('kernelMatrix', '${matrix}');
    })();`;
    await wc.executeJavaScript(svgScript, true).catch(() => {});
  } else {
    await wc
      .executeJavaScript(
        `(() => { const el = document.getElementById('__genetta_filter_svg'); if (el) el.remove(); })()`,
        true,
      )
      .catch(() => {});
  }

  const parts: string[] = [];
  if (Math.abs(filter.brightness - 1) >= 0.005) {
    parts.push(`brightness(${filter.brightness.toFixed(2)})`);
  }
  if (Math.abs(filter.contrast - 1) >= 0.005) {
    parts.push(`contrast(${filter.contrast.toFixed(2)})`);
  }
  if (Math.abs(filter.saturate - 1) >= 0.005) {
    parts.push(`saturate(${filter.saturate.toFixed(2)})`);
  }
  if (useSharp) {
    parts.push('url(#__genetta_sharpen)');
  }

  if (parts.length > 0 && !wc.isDestroyed()) {
    try {
      state.cssKey = await wc.insertCSS(`video { filter: ${parts.join(' ')} !important; }`);
    } catch {
      // Ignore transient navigation failures
    }
  }
}

export function enqueueFilterUpdate(wc: WebContents, filter: ImageFilterProfile): void {
  if (wc.isDestroyed()) return;
  const state = getFilterState(wc);
  state.pending = filter;
  if (state.running) return;

  state.running = true;
  void (async () => {
    while (state.pending && !wc.isDestroyed()) {
      const next = state.pending;
      state.pending = null;
      await applyFilterNow(wc, state, next);
    }
    state.running = false;
  })();
}

export async function controlMedia(
  wc: WebContents,
  action: MediaControlAction,
  value?: number,
): Promise<boolean> {
  if (wc.isDestroyed()) return false;
  const safeVal =
    typeof value === 'number' && Number.isFinite(value) ? value : null;

  const script = `(() => {
    const videos = Array.from(document.querySelectorAll('video'));
    const audios = Array.from(document.querySelectorAll('audio'));
    let el = videos.find(v => !v.paused && v.readyState >= 2)
      || videos.sort((a, b) => (b.videoWidth * b.videoHeight) - (a.videoWidth * a.videoHeight))[0]
      || audios.find(a => !a.paused)
      || audios[0];
    if (!el) return false;
    const action = ${JSON.stringify(action)};
    const val = ${safeVal === null ? 'null' : String(safeVal)};
    if (action === 'toggle-play') {
      if (el.paused) el.play().catch(() => {});
      else el.pause();
    } else if (action === 'pause') {
      el.pause();
    } else if (action === 'seek-back') {
      el.currentTime = Math.max(0, el.currentTime - 10);
    } else if (action === 'seek-forward') {
      const max = Number.isFinite(el.duration) ? el.duration : el.currentTime + 10;
      el.currentTime = Math.min(max, el.currentTime + 10);
    } else if (action === 'toggle-mute') {
      el.muted = !el.muted;
    } else if (action === 'set-volume' && val !== null) {
      el.volume = Math.max(0, Math.min(1, val));
      if (el.volume > 0 && el.muted) el.muted = false;
    } else if (action === 'set-rate' && val !== null) {
      el.playbackRate = Math.max(0.5, Math.min(2, val));
    }
    return true;
  })();`;

  try {
    return Boolean(await wc.executeJavaScript(script, true));
  } catch {
    return false;
  }
}

function suggestOledHz(fps: number | null): number | null {
  if (fps === null || fps < 10) return null;
  if (fps >= 23.5 && fps <= 24.5) return 72;
  if (fps >= 24.6 && fps <= 25.5) return 75;
  if (fps >= 29.5 && fps <= 30.5) return 90;
  if (fps >= 59 && fps <= 61) return 60;
  return null;
}

export async function readVideoStats(
  wc: WebContents,
  decodeMode: VideoDecodeMode,
): Promise<VideoStatsPayload> {
  const empty: VideoStatsPayload = {
    hasVideo: false,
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
    decodeMode,
    currentTime: 0,
    duration: 0,
  };
  if (wc.isDestroyed()) return empty;

  const script = `(() => {
    const videos = Array.from(document.querySelectorAll('video'));
    const v = videos.find(x => !x.paused && x.readyState >= 2)
      || videos.sort((a, b) => (b.videoWidth * b.videoHeight) - (a.videoWidth * a.videoHeight))[0];
    if (!v) return null;
    const q = typeof v.getVideoPlaybackQuality === 'function' ? v.getVideoPlaybackQuality() : null;
    return {
      paused: Boolean(v.paused),
      muted: Boolean(v.muted),
      volume: Number(v.volume ?? 1),
      playbackRate: Number(v.playbackRate ?? 1),
      width: Number(v.videoWidth ?? 0),
      height: Number(v.videoHeight ?? 0),
      totalFrames: Number(q?.totalVideoFrames ?? 0),
      droppedFrames: Number(q?.droppedVideoFrames ?? 0),
      currentTime: Number(v.currentTime ?? 0),
      duration: Number.isFinite(v.duration) ? Number(v.duration) : 0,
    };
  })();`;

  try {
    const raw = (await wc.executeJavaScript(script, true)) as {
      paused: boolean;
      muted: boolean;
      volume: number;
      playbackRate: number;
      width: number;
      height: number;
      totalFrames: number;
      droppedFrames: number;
      currentTime: number;
      duration: number;
    } | null;

    if (!raw) return empty;

    const now = Date.now();
    const prev = fpsSamples.get(wc);
    let fps: number | null = null;
    if (prev && raw.totalFrames >= prev.frames && now - prev.time >= 400) {
      const df = raw.totalFrames - prev.frames;
      const dt = (now - prev.time) / 1000;
      if (df > 0 && dt > 0) {
        fps = Number((df / dt).toFixed(1));
      }
    }
    fpsSamples.set(wc, { time: now, frames: raw.totalFrames });

    return {
      hasVideo: true,
      ...raw,
      fps,
      suggestedHz: suggestOledHz(fps),
      decodeMode,
    };
  } catch {
    return empty;
  }
}
