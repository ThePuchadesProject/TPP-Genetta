import type { WebContents } from 'electron';
import type {
  ImageFilterProfile,
  MediaControlAction,
  TabMediaProgress,
  VideoDecodeMode,
  VideoStatsPayload,
} from '../shared/types.js';

type FilterQueueState = {
  running: boolean;
  pending: ImageFilterProfile | null;
  cssKey: string | null;
}

type FpsSample = {
  time: number;
  frames: number;
}

const filterStates = new WeakMap<WebContents, FilterQueueState>();
const fpsSamples = new WeakMap<WebContents, FpsSample>();
let svgFilterSeq = 0;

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
    filter.sharpness < 0.005 &&
    Math.abs(filter.gamma - 1) < 0.005 &&
    Math.abs(filter.warmth) < 0.005 &&
    filter.blackLift < 0.005 &&
    filter.fitMode === 'contain';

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
  const useGamma = Math.abs(filter.gamma - 1) >= 0.005;
  const useWarmth = Math.abs(filter.warmth) >= 0.005;
  const useBlackLift = filter.blackLift > 0.005;
  const useSvg = useSharp || useGamma || useWarmth || useBlackLift;

  let activeFilterId: string | null = null;
  if (useSvg) {
    activeFilterId = `__genetta_fx_${++svgFilterSeq}`;
    const gammaExp = useGamma
      ? Number((1 / Math.max(0.6, Math.min(1.4, filter.gamma))).toFixed(4))
      : null;
    const liftVal = useBlackLift
      ? Number(Math.max(0, Math.min(0.35, filter.blackLift)).toFixed(4))
      : null;
    const warmthVals = useWarmth
      ? (() => {
          const w = Math.max(-1, Math.min(1, filter.warmth));
          const r = Number((w >= 0 ? 1 + w * 0.2 : 1 + w * 0.24).toFixed(4));
          const g = Number((w >= 0 ? 1 - w * 0.02 : 1 + w * 0.04).toFixed(4));
          const b = Number((w >= 0 ? 1 - w * 0.42 : 1 - w * 0.22).toFixed(4));
          return `${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0`;
        })()
      : null;
    const sharpMatrix = useSharp
      ? (() => {
          const s = Number((filter.sharpness * 1.1).toFixed(4));
          const center = Number((1 + 4 * s).toFixed(4));
          const neg = Number((-s).toFixed(4));
          return `0 ${neg} 0 ${neg} ${center} ${neg} 0 ${neg} 0`;
        })()
      : null;

    // Pure DOM construction via createElementNS — avoids Trusted Types CSP blocks
    // on YouTube, Netflix, etc., and uses a fresh filter id on every update so
    // Skia invalidates its cached GPU filter graph.
    const svgScript = `(() => {
      const NS = 'http://www.w3.org/2000/svg';
      let svg = document.getElementById('__genetta_filter_svg');
      if (!svg) {
        svg = document.createElementNS(NS, 'svg');
        svg.id = '__genetta_filter_svg';
        svg.setAttribute('width', '0');
        svg.setAttribute('height', '0');
        svg.setAttribute('aria-hidden', 'true');
        svg.style.position = 'fixed';
        svg.style.left = '-9999px';
        svg.style.top = '-9999px';
        svg.style.width = '0';
        svg.style.height = '0';
        svg.style.pointerEvents = 'none';
      }
      if (!svg.isConnected) {
        const host = document.body || document.documentElement;
        if (host) host.appendChild(svg);
      }
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const defs = document.createElementNS(NS, 'defs');
      const flt = document.createElementNS(NS, 'filter');
      flt.setAttribute('id', ${JSON.stringify(activeFilterId)});
      flt.setAttribute('color-interpolation-filters', 'sRGB');
      flt.setAttribute('x', '0%');
      flt.setAttribute('y', '0%');
      flt.setAttribute('width', '100%');
      flt.setAttribute('height', '100%');

      const gExp = ${gammaExp === null ? 'null' : String(gammaExp)};
      if (gExp !== null) {
        const ct = document.createElementNS(NS, 'feComponentTransfer');
        for (const ch of ['feFuncR', 'feFuncG', 'feFuncB']) {
          const fn = document.createElementNS(NS, ch);
          fn.setAttribute('type', 'gamma');
          fn.setAttribute('exponent', String(gExp));
          ct.appendChild(fn);
        }
        flt.appendChild(ct);
      }

      const bLift = ${liftVal === null ? 'null' : String(liftVal)};
      if (bLift !== null) {
        const slope = String(Number((1 - bLift).toFixed(4)));
        const intercept = String(bLift);
        const ctLift = document.createElementNS(NS, 'feComponentTransfer');
        for (const ch of ['feFuncR', 'feFuncG', 'feFuncB']) {
          const fn = document.createElementNS(NS, ch);
          fn.setAttribute('type', 'linear');
          fn.setAttribute('slope', slope);
          fn.setAttribute('intercept', intercept);
          ctLift.appendChild(fn);
        }
        flt.appendChild(ctLift);
      }

      const wMat = ${warmthVals === null ? 'null' : JSON.stringify(warmthVals)};
      if (wMat !== null) {
        const cm = document.createElementNS(NS, 'feColorMatrix');
        cm.setAttribute('type', 'matrix');
        cm.setAttribute('values', wMat);
        flt.appendChild(cm);
      }

      const sMat = ${sharpMatrix === null ? 'null' : JSON.stringify(sharpMatrix)};
      if (sMat !== null) {
        const conv = document.createElementNS(NS, 'feConvolveMatrix');
        conv.setAttribute('order', '3');
        conv.setAttribute('edgeMode', 'duplicate');
        conv.setAttribute('preserveAlpha', 'true');
        conv.setAttribute('kernelMatrix', sMat);
        flt.appendChild(conv);
      }

      defs.appendChild(flt);
      svg.appendChild(defs);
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

  const filterParts: string[] = [];
  if (Math.abs(filter.brightness - 1) >= 0.005) {
    filterParts.push(`brightness(${filter.brightness.toFixed(2)})`);
  }
  if (Math.abs(filter.contrast - 1) >= 0.005) {
    filterParts.push(`contrast(${filter.contrast.toFixed(2)})`);
  }
  if (Math.abs(filter.saturate - 1) >= 0.005) {
    filterParts.push(`saturate(${filter.saturate.toFixed(2)})`);
  }
  if (activeFilterId) {
    filterParts.push(`url(#${activeFilterId})`);
  }

  const cssRules: string[] = [];
  const extraRules: string[] = [];
  if (filterParts.length > 0) {
    cssRules.push(`filter: ${filterParts.join(' ')} !important;`);
  }
  if (filter.fitMode === 'cover') {
    cssRules.push(
      'object-fit: cover !important; width: 100% !important; height: 100% !important; left: 0 !important; top: 0 !important;',
    );
    extraRules.push(
      '.html5-video-container { width: 100% !important; height: 100% !important; }',
    );
  } else if (filter.fitMode === 'zoom219') {
    cssRules.push(
      'transform: scale(1.33) !important; transform-origin: center center !important;',
    );
  } else if (filter.fitMode === 'fill') {
    cssRules.push(
      'object-fit: fill !important; width: 100% !important; height: 100% !important; left: 0 !important; top: 0 !important;',
    );
    extraRules.push(
      '.html5-video-container { width: 100% !important; height: 100% !important; }',
    );
  }

  if ((cssRules.length > 0 || extraRules.length > 0) && !wc.isDestroyed()) {
    try {
      const css = [`video { ${cssRules.join(' ')} }`, ...extraRules].join(' ');
      state.cssKey = await wc.insertCSS(css);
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
  preferredState?: 'play' | 'pause',
): Promise<boolean> {
  if (wc.isDestroyed()) return false;
  const safeVal =
    typeof value === 'number' && Number.isFinite(value) ? value : null;

  const script = `(() => {
    const action = ${JSON.stringify(action)};
    const val = ${safeVal === null ? 'null' : String(safeVal)};
    const preferred = ${preferredState ? JSON.stringify(preferredState) : 'null'};

    if (action === 'toggle-play' && /(^|\\.)spotify\\.com$/i.test(location.hostname)) {
      const spotifyBtn = document.querySelector('[data-testid="control-button-playpause"]');
      if (spotifyBtn && typeof spotifyBtn.click === 'function') {
        spotifyBtn.click();
        return true;
      }
    }

    const videos = [];
    const audios = [];
    const collect = (root) => {
      if (!root) return;
      if (typeof root.querySelectorAll === 'function') {
        for (const v of root.querySelectorAll('video')) videos.push(v);
        for (const a of root.querySelectorAll('audio')) audios.push(a);
        for (const node of root.querySelectorAll('*')) {
          if (node.shadowRoot) collect(node.shadowRoot);
        }
      }
    };
    collect(document);

    const isRealMedia = (m) =>
      m.readyState >= 2 || !m.paused || m.currentTime > 0 || Boolean(m.srcObject);

    const realVideos = videos.filter(isRealMedia);
    const realAudios = audios.filter(isRealMedia);

    let el = realVideos.find(v => !v.paused)
      || realAudios.find(a => !a.paused)
      || realVideos.sort((a, b) => (b.videoWidth * b.videoHeight) - (a.videoWidth * a.videoHeight))[0]
      || realAudios[0];

    if (!el) {
      if (action === 'toggle-play') {
        const spotifyBtn = document.querySelector('[data-testid="control-button-playpause"]');
        if (spotifyBtn && typeof spotifyBtn.click === 'function') {
          spotifyBtn.click();
          return true;
        }
        const candidates = document.querySelectorAll(
          'button[aria-label*="Pause" i], button[aria-label*="Pausa" i], button[aria-label*="Play" i], button[aria-label*="Reproducir" i], button[title*="Pause" i], button[title*="Pausa" i], button[title*="Play" i], button[title*="Reproducir" i]',
        );
        for (const btn of candidates) {
          if (typeof btn.click === 'function') {
            btn.click();
            return true;
          }
        }
      }
      return false;
    }

    if (action === 'toggle-play') {
      if (preferred === 'pause') el.pause();
      else if (preferred === 'play') el.play().catch(() => {});
      else if (el.paused) el.play().catch(() => {});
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

  const frames =
    wc.mainFrame && Array.isArray(wc.mainFrame.framesInSubtree) && wc.mainFrame.framesInSubtree.length > 0
      ? wc.mainFrame.framesInSubtree
      : wc.mainFrame
        ? [wc.mainFrame]
        : [];

  for (const frame of frames) {
    if (wc.isDestroyed()) return false;
    try {
      const ok = Boolean(await frame.executeJavaScript(script, true));
      if (ok) return true;
    } catch {
      // Frame may be navigating or detached; try next frame
    }
  }
  return false;
}

function suggestRefreshRates(fps: number | null): {
  suggestedHz: number | null;
  suggestedHzOptions: number[];
} {
  if (fps === null || fps < 10) return { suggestedHz: null, suggestedHzOptions: [] };
  if (fps >= 23.5 && fps <= 24.5) return { suggestedHz: 72, suggestedHzOptions: [48, 72] };
  if (fps >= 24.6 && fps <= 25.5) return { suggestedHz: 50, suggestedHzOptions: [50, 75] };
  if (fps >= 29.5 && fps <= 30.5) return { suggestedHz: 60, suggestedHzOptions: [60, 90] };
  if (fps >= 49.5 && fps <= 50.5) return { suggestedHz: 50, suggestedHzOptions: [50] };
  if (fps >= 59 && fps <= 61) return { suggestedHz: 60, suggestedHzOptions: [60] };
  return { suggestedHz: null, suggestedHzOptions: [] };
}

export async function readVideoStats(
  wc: WebContents,
  decodeMode: VideoDecodeMode,
): Promise<VideoStatsPayload> {
  const empty: VideoStatsPayload = {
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
    suggestedHzOptions: [],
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
    if (v) {
      const q = typeof v.getVideoPlaybackQuality === 'function' ? v.getVideoPlaybackQuality() : null;
      return {
        hasVideo: true,
        hasMedia: true,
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
    }
    const audios = Array.from(document.querySelectorAll('audio'));
    const a = audios.find(x => !x.paused) || audios[0];
    if (a) {
      return {
        hasVideo: false,
        hasMedia: true,
        paused: Boolean(a.paused),
        muted: Boolean(a.muted),
        volume: Number(a.volume ?? 1),
        playbackRate: Number(a.playbackRate ?? 1),
        width: 0,
        height: 0,
        totalFrames: 0,
        droppedFrames: 0,
        currentTime: Number(a.currentTime ?? 0),
        duration: Number.isFinite(a.duration) ? Number(a.duration) : 0,
      };
    }
    return null;
  })();`;

  try {
    const raw = (await wc.executeJavaScript(script, true)) as {
      hasVideo: boolean;
      hasMedia: boolean;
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

    let fps: number | null = null;
    if (raw.hasVideo) {
      const now = Date.now();
      const prev = fpsSamples.get(wc);
      if (prev && raw.totalFrames >= prev.frames && now - prev.time >= 400) {
        const df = raw.totalFrames - prev.frames;
        const dt = (now - prev.time) / 1000;
        if (df > 0 && dt > 0) {
          fps = Number((df / dt).toFixed(1));
        }
      }
      fpsSamples.set(wc, { time: now, frames: raw.totalFrames });
    }

    const hzAdvice = raw.hasVideo
      ? suggestRefreshRates(fps)
      : { suggestedHz: null, suggestedHzOptions: [] };

    return {
      ...raw,
      fps,
      suggestedHz: hzAdvice.suggestedHz,
      suggestedHzOptions: hzAdvice.suggestedHzOptions,
      decodeMode,
    };
  } catch {
    return empty;
  }
}

export async function readPlaybackProgress(
  wc: WebContents,
): Promise<{ currentTime: number; duration: number; paused: boolean } | null> {
  if (wc.isDestroyed()) return null;

  const script = `(() => {
    const videos = [];
    const collect = (root) => {
      if (!root || typeof root.querySelectorAll !== 'function') return;
      for (const v of root.querySelectorAll('video')) videos.push(v);
      for (const node of root.querySelectorAll('*')) {
        if (node.shadowRoot) collect(node.shadowRoot);
      }
    };
    collect(document);
    const candidates = videos.filter(
      (v) => v.readyState >= 1 && Number.isFinite(v.duration) && v.duration >= 120,
    );
    if (candidates.length === 0) return null;
    const v =
      candidates.find((x) => !x.paused) ||
      candidates.sort(
        (a, b) => b.videoWidth * b.videoHeight - a.videoWidth * a.videoHeight,
      )[0];
    return {
      currentTime: Number(v.currentTime ?? 0),
      duration: Number(v.duration ?? 0),
      paused: Boolean(v.paused),
    };
  })();`;

  const frames =
    wc.mainFrame &&
    Array.isArray(wc.mainFrame.framesInSubtree) &&
    wc.mainFrame.framesInSubtree.length > 0
      ? wc.mainFrame.framesInSubtree
      : wc.mainFrame
        ? [wc.mainFrame]
        : [];

  for (const frame of frames) {
    if (wc.isDestroyed()) return null;
    try {
      const res = (await frame.executeJavaScript(script, true)) as {
        currentTime: number;
        duration: number;
        paused: boolean;
      } | null;
      if (res && Number.isFinite(res.duration) && res.duration >= 120) {
        return res;
      }
    } catch {
      // Frame navigating or detached
    }
  }
  return null;
}

/**
 * Reads live playback progress from <video> or <audio> elements (including Shadow DOM).
 * Supports finite VOD tracks/videos and live streams (duration === Infinity).
 */
export async function readLiveMediaProgress(
  wc: WebContents,
): Promise<TabMediaProgress | null> {
  if (wc.isDestroyed()) return null;

  const script = `(() => {
    const items = [];
    const collect = (root) => {
      if (!root || typeof root.querySelectorAll !== 'function') return;
      for (const el of root.querySelectorAll('video, audio')) items.push(el);
      for (const node of root.querySelectorAll('*')) {
        if (node.shadowRoot) collect(node.shadowRoot);
      }
    };
    collect(document);
    const candidates = items.filter((el) => {
      if (el.readyState < 1) return false;
      const d = el.duration;
      return (Number.isFinite(d) && d > 0) || d === Infinity;
    });
    if (candidates.length === 0) return null;
    const area = (el) =>
      el.tagName === 'VIDEO' ? (el.videoWidth || 0) * (el.videoHeight || 0) : 0;
    const el =
      candidates.find((x) => !x.paused) ||
      candidates.find((x) => x.currentTime > 0) ||
      candidates.sort((a, b) => area(b) - area(a))[0];
    const d = el.duration;
    const isLive = !Number.isFinite(d);
    return {
      currentTime: Number(el.currentTime || 0),
      duration: isLive ? 0 : Number(d),
      paused: Boolean(el.paused),
      isLive,
    };
  })();`;

  const frames =
    wc.mainFrame &&
    Array.isArray(wc.mainFrame.framesInSubtree) &&
    wc.mainFrame.framesInSubtree.length > 0
      ? wc.mainFrame.framesInSubtree
      : wc.mainFrame
        ? [wc.mainFrame]
        : [];

  for (const frame of frames) {
    if (wc.isDestroyed()) return null;
    try {
      const res = (await frame.executeJavaScript(script, true)) as TabMediaProgress | null;
      if (
        res &&
        Number.isFinite(res.currentTime) &&
        (res.isLive || (Number.isFinite(res.duration) && res.duration > 0))
      ) {
        return res;
      }
    } catch {
      // Frame navigating or detached
    }
  }
  return null;
}

/**
 * Seeks to targetSec ONLY if the player is still near the start (< 5s).
 * Never overrides platforms that already resume playback on their own.
 * Returns true when seeking succeeded or the site already resumed past 5s.
 */
export async function seekVideoIfNearStart(
  wc: WebContents,
  targetSec: number,
): Promise<boolean> {
  if (wc.isDestroyed() || !Number.isFinite(targetSec) || targetSec < 5) {
    return true;
  }

  const script = `(() => {
    const target = ${Number(targetSec.toFixed(1))};
    const videos = [];
    const collect = (root) => {
      if (!root || typeof root.querySelectorAll !== 'function') return;
      for (const v of root.querySelectorAll('video')) videos.push(v);
      for (const node of root.querySelectorAll('*')) {
        if (node.shadowRoot) collect(node.shadowRoot);
      }
    };
    collect(document);
    const candidates = videos.filter(
      (v) => v.readyState >= 1 && Number.isFinite(v.duration) && v.duration >= 120,
    );
    if (candidates.length === 0) return false;
    const v =
      candidates.find((x) => !x.paused) ||
      candidates.sort(
        (a, b) => b.videoWidth * b.videoHeight - a.videoWidth * a.videoHeight,
      )[0];
    if (v.currentTime >= 10) return true;
    if (target < v.duration - 10) {
      v.currentTime = target;
      return Math.abs(v.currentTime - target) < 5;
    }
    return true;
  })();`;

  const frames =
    wc.mainFrame &&
    Array.isArray(wc.mainFrame.framesInSubtree) &&
    wc.mainFrame.framesInSubtree.length > 0
      ? wc.mainFrame.framesInSubtree
      : wc.mainFrame
        ? [wc.mainFrame]
        : [];

  for (const frame of frames) {
    if (wc.isDestroyed()) return false;
    try {
      const done = Boolean(await frame.executeJavaScript(script, true));
      if (done) return true;
    } catch {
      // Frame navigating or detached
    }
  }
  return false;
}
