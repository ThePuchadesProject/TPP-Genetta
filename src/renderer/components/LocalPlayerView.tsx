import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_IMAGE_FILTER,
  IMAGE_FILTER_PRESETS,
  type ImageFilterProfile,
  type LocalEmbeddedAudioTrack,
  type LocalEmbeddedSubtitleTrack,
  type LocalMediaItem,
  type LocalMediaProbeResult,
  type LocaleCode,
  type OnlineSubtitleResult,
  type VideoFitMode,
} from '../../shared/types.js';

interface ChromiumAudioTrack {
  id: string;
  label: string;
  language: string;
  enabled: boolean;
}

interface ChromiumAudioTrackList {
  length: number;
  [index: number]: ChromiumAudioTrack;
}

interface LocalPlayerViewProps {
  t: (key: string, params?: Record<string, string | number>) => string;
  profileLocale: LocaleCode;
  hasOpenSubtitlesApiKey: boolean;
  gamepadConnected: boolean;
  isGamingMode: boolean;
  isFullscreen: boolean;
  isPip: boolean;
  sleepTimerEndsAt: number | null;
  onSetPip: (next: boolean) => void;
  onClose: () => void;
  onToggleFullscreen: () => void;
}

const SUBTITLE_LANG_OPTIONS: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'es', label: 'Español (ES)' },
  { code: 'en', label: 'English (EN)' },
  { code: 'ca', label: 'Català / Valencià (CA)' },
  { code: 'eu', label: 'Euskara (EU)' },
  { code: 'gl', label: 'Galego (GL)' },
  { code: 'fr', label: 'Français (FR)' },
  { code: 'de', label: 'Deutsch (DE)' },
  { code: 'it', label: 'Italiano (IT)' },
  { code: 'pt-pt', label: 'Português (PT)' },
  { code: 'pt-br', label: 'Português (BR)' },
  { code: 'nl', label: 'Nederlands (NL)' },
  { code: 'ja', label: '日本語 (JA)' },
  { code: 'ko', label: '한국어 (KO)' },
  { code: 'zh-cn', label: '中文 (ZH)' },
  { code: 'pl', label: 'Polski (PL)' },
  { code: 'ar', label: 'العربية (AR)' },
  { code: 'ru', label: 'Русский (RU)' },
  { code: 'tr', label: 'Türkçe (TR)' },
  { code: 'all', label: '*' },
];

function localeToSubLang(locale: LocaleCode): string {
  switch (locale) {
    case 'es': return 'es';
    case 'ca':
    case 'ca-valencia': return 'ca';
    case 'eu': return 'eu';
    case 'gl': return 'gl';
    case 'en-US':
    case 'en-GB': return 'en';
    case 'fr': return 'fr';
    case 'de': return 'de';
    case 'it': return 'it';
    case 'pt': return 'pt-pt';
    case 'pt-BR': return 'pt-br';
    case 'nl': return 'nl';
    case 'ja': return 'ja';
    case 'ko': return 'ko';
    case 'zh-CN': return 'zh-cn';
    case 'pl': return 'pl';
    case 'ar': return 'ar';
    case 'ru': return 'ru';
    case 'tr': return 'tr';
    default: return 'en';
  }
}

function formatEmbeddedAudioLabel(
  track: LocalEmbeddedAudioTrack,
  index: number,
): string {
  const parts: string[] = [];
  if (track.language) parts.push(track.language.toUpperCase());
  if (track.title) parts.push(track.title);
  if (parts.length === 0) parts.push(`#${index + 1}`);
  const meta: string[] = [];
  if (track.codec) meta.push(track.codec.toUpperCase());
  if (track.channels > 0) meta.push(`${track.channels}ch`);
  return meta.length > 0 ? `${parts.join(' · ')} (${meta.join(' ')})` : parts.join(' · ');
}

function formatEmbeddedSubLabel(
  track: LocalEmbeddedSubtitleTrack,
  index: number,
): string {
  const parts: string[] = [];
  if (track.language) parts.push(track.language.toUpperCase());
  if (track.title) parts.push(track.title);
  if (parts.length === 0) parts.push(`#${index + 1}`);
  const flags: string[] = [];
  if (track.isForced) flags.push('Forced');
  if (track.codec) flags.push(track.codec.toUpperCase());
  return flags.length > 0 ? `${parts.join(' · ')} (${flags.join(' ')})` : parts.join(' · ');
}

interface ParsedCue {
  start: number;
  end: number;
  lines: string[];
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const TIMER_OPTIONS: Array<number | null> = [null, 15, 30, 60];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }
  return `${m}:${String(r).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatRemaining(endsAt: number, now: number): string {
  const sec = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function parseTimestamp(ts: string): number {
  const clean = ts.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function sanitizeCueLines(lines: string[]): string[] {
  return lines
    .map((raw) =>
      raw
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .trim(),
    )
    .filter(Boolean);
}

function parseWebVttCues(vttText: string): ParsedCue[] {
  const blocks = vttText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split(/\n\s*\n/);
  const cues: ParsedCue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trimEnd());
    const timingIdx = lines.findIndex((l) => l.includes('-->'));
    if (timingIdx === -1) continue;
    const timingLine = lines[timingIdx];
    const [startRaw, endRest] = timingLine.split('-->');
    if (!startRaw || !endRest) continue;
    const endRaw = endRest.trim().split(/\s+/)[0];
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(endRaw);
    const textLines = sanitizeCueLines(lines.slice(timingIdx + 1));
    if (end > start && textLines.length > 0) {
      cues.push({ start, end, lines: textLines });
    }
  }
  return cues;
}

export function LocalPlayerView({
  t,
  profileLocale,
  hasOpenSubtitlesApiKey,
  gamepadConnected,
  isGamingMode,
  isFullscreen,
  isPip,
  sleepTimerEndsAt,
  onSetPip,
  onClose,
  onToggleFullscreen,
}: LocalPlayerViewProps) {
  const [queue, setQueue] = useState<LocalMediaItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<'none' | 'queue' | 'panel'>('none');
  const [searchQuery, setSearchQuery] = useState('');

  const [paused, setPaused] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playError, setPlayError] = useState<string | null>(null);

  const [subtitleName, setSubtitleName] = useState<string | null>(null);
  const [subtitleCues, setSubtitleCues] = useState<ParsedCue[]>([]);
  const [subtitleOffsetSec, setSubtitleOffsetSec] = useState(0);
  const [subtitleLines, setSubtitleLines] = useState<string[]>([]);
  const [activeSubKey, setActiveSubKey] = useState<string>('off');
  const [extractingSubIdx, setExtractingSubIdx] = useState<number | null>(null);
  const [subExtractError, setSubExtractError] = useState<string | null>(null);

  const [probeResult, setProbeResult] = useState<LocalMediaProbeResult | null>(null);
  const [nativeAudioTracks, setNativeAudioTracks] = useState<
    Array<{ index: number; label: string; language: string; enabled: boolean }>
  >([]);
  const [activeNativeAudioIdx, setActiveNativeAudioIdx] = useState(0);
  const [nativeTextTracks, setNativeTextTracks] = useState<
    Array<{ index: number; label: string; language: string }>
  >([]);

  const [subSearchOpen, setSubSearchOpen] = useState(false);
  const [subSearchQuery, setSubSearchQuery] = useState('');
  const [subSearchLang, setSubSearchLang] = useState(() => localeToSubLang(profileLocale));
  const [subSearching, setSubSearching] = useState(false);
  const [subSearchResults, setSubSearchResults] = useState<OnlineSubtitleResult[] | null>(null);
  const [subSearchError, setSubSearchError] = useState<string | null>(null);
  const [downloadingSubId, setDownloadingSubId] = useState<number | null>(null);
  const [subRemaining, setSubRemaining] = useState<number | null>(null);
  const [lastDownloadedSub, setLastDownloadedSub] = useState<{
    rawText: string;
    language: string;
  } | null>(null);
  const [subSavedMessage, setSubSavedMessage] = useState<string | null>(null);

  const [imageFilter, setImageFilter] = useState<ImageFilterProfile>({
    ...DEFAULT_IMAGE_FILTER,
  });
  const [audioBoost, setAudioBoost] = useState(1);
  const [audioNightMode, setAudioNightMode] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const osdHoveredRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioGainRef = useRef<GainNode | null>(null);
  const audioCompRef = useRef<DynamicsCompressorNode | null>(null);
  const audioElConnectedRef = useRef<HTMLMediaElement | null>(null);
  const audioSrcNodeRef = useRef<MediaElementAudioSourceNode | null>(null);

  const activeItem = useMemo(
    () => queue.find((item) => item.id === activeId) ?? null,
    [queue, activeId],
  );

  const filteredQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return queue;
    return queue.filter((item) => item.name.toLowerCase().includes(q));
  }, [queue, searchQuery]);

  useEffect(() => {
    let mounted = true;
    void window.genetta.setLocalMediaActive(true);
    void window.genetta.getLocalMediaFilter().then((saved) => {
      if (mounted) setImageFilter(saved);
    });
    const offSleep = window.genetta.onSleepTimerFired(() => {
      mediaRef.current?.pause();
      void window.genetta.setLocalMediaPlaying(false);
    });
    return () => {
      mounted = false;
      offSleep();
      void window.genetta.setLocalMediaPlaying(false);
      void window.genetta.setLocalMediaActive(false);
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        audioGainRef.current = null;
        audioCompRef.current = null;
        audioElConnectedRef.current = null;
        audioSrcNodeRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (isPip) setOpenMenu('none');
  }, [isPip]);

  useEffect(() => {
    if (!sleepTimerEndsAt) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [sleepTimerEndsAt]);

  // Reset per-item playback state and load sibling subtitle automatically.
  useEffect(() => {
    setPlayError(null);
    setCurrentTime(0);
    setDuration(0);
    setSubtitleOffsetSec(0);
    setSubtitleLines([]);
    if (activeItem?.autoSubtitleVtt) {
      setSubtitleName(activeItem.autoSubtitleName ?? 'Subtitle');
      setSubtitleCues(parseWebVttCues(activeItem.autoSubtitleVtt));
      setActiveSubKey('auto');
    } else {
      setSubtitleName(null);
      setSubtitleCues([]);
      setActiveSubKey('off');
    }
    setProbeResult(null);
    setNativeAudioTracks([]);
    setActiveNativeAudioIdx(0);
    setNativeTextTracks([]);
    setExtractingSubIdx(null);
    setSubExtractError(null);
    setSubSearchOpen(false);
    setSubSearchResults(null);
    setSubSearchError(null);
    setDownloadingSubId(null);
    setSubRemaining(null);
    setLastDownloadedSub(null);
    setSubSavedMessage(null);
    setSubSearchQuery('');

    let cancelled = false;
    if (activeItem && activeItem.kind === 'video') {
      void window.genetta.probeLocalMedia(activeItem.id).then((res) => {
        if (cancelled) return;
        setProbeResult({
          ffprobeAvailable: res.ffprobeAvailable,
          audioTracks: res.audioTracks,
          subtitleTracks: res.subtitleTracks,
        });
        const pq = res.parsedQuery;
        if (pq.isEpisode && pq.season && pq.episode) {
          setSubSearchQuery(
            `${pq.query} S${String(pq.season).padStart(2, '0')}E${String(pq.episode).padStart(2, '0')}`,
          );
        } else {
          setSubSearchQuery(pq.query || activeItem.name);
        }
      });
    }
    const el = mediaRef.current;
    if (el && activeItem) {
      el.playbackRate = playbackRate;
      el.volume = volume;
      el.muted = muted;
      el.play().catch(() => {});
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.id]);

  // Lazy Web Audio graph for Boost (100%–200%) and Night Audio compression.
  useEffect(() => {
    const el = mediaRef.current;
    const needsFx = audioBoost > 1.01 || audioNightMode;
    if (!el || !activeItem) return;

    if (audioElConnectedRef.current !== el) {
      if (!needsFx) return;
      try {
        if (audioCtxRef.current) {
          void audioCtxRef.current.close().catch(() => {});
        }
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const src = ctx.createMediaElementSource(el);
        const comp = ctx.createDynamicsCompressor();
        const gain = ctx.createGain();
        src.connect(comp);
        comp.connect(gain);
        gain.connect(ctx.destination);
        audioCtxRef.current = ctx;
        audioSrcNodeRef.current = src;
        audioCompRef.current = comp;
        audioGainRef.current = gain;
        audioElConnectedRef.current = el;
      } catch {
        return;
      }
    }

    const ctx = audioCtxRef.current;
    const comp = audioCompRef.current;
    const gain = audioGainRef.current;
    if (!ctx || !comp || !gain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    gain.gain.setTargetAtTime(audioBoost, ctx.currentTime, 0.04);
    if (audioNightMode) {
      comp.threshold.setTargetAtTime(-26, ctx.currentTime, 0.04);
      comp.knee.setTargetAtTime(24, ctx.currentTime, 0.04);
      comp.ratio.setTargetAtTime(6, ctx.currentTime, 0.04);
      comp.attack.setTargetAtTime(0.005, ctx.currentTime, 0.04);
      comp.release.setTargetAtTime(0.18, ctx.currentTime, 0.04);
    } else {
      comp.threshold.setTargetAtTime(0, ctx.currentTime, 0.04);
      comp.ratio.setTargetAtTime(1, ctx.currentTime, 0.04);
    }
  }, [audioBoost, audioNightMode, activeItem?.id, activeItem?.kind]);

  const bumpControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (
      activeItem?.kind === 'video' &&
      openMenu === 'none' &&
      !paused &&
      !osdHoveredRef.current
    ) {
      hideTimerRef.current = window.setTimeout(() => {
        if (!osdHoveredRef.current) setControlsVisible(false);
      }, 2800);
    }
  }, [activeItem?.kind, openMenu, paused]);

  useEffect(() => {
    bumpControls();
    return () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, [bumpControls]);

  useEffect(() => {
    if (subtitleCues.length === 0) {
      setSubtitleLines([]);
      return;
    }
    const syncTime = currentTime - subtitleOffsetSec;
    const activeLines: string[] = [];
    for (const cue of subtitleCues) {
      if (cue.start <= syncTime && syncTime <= cue.end) {
        activeLines.push(...cue.lines);
      }
    }
    setSubtitleLines(activeLines);
  }, [currentTime, subtitleOffsetSec, subtitleCues]);

  const appendItems = (incoming: LocalMediaItem[]) => {
    if (incoming.length === 0) return;
    setQueue((prev) => {
      const seen = new Set(prev.map((x) => x.id));
      const merged = [...prev];
      for (const item of incoming) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
      return merged;
    });
    if (!activeId) {
      setActiveId(incoming[0].id);
    }
  };

  const handleOpenFiles = async () => {
    const res = await window.genetta.pickLocalMediaFiles();
    if (res.ok && res.items && res.items.length > 0) {
      appendItems(res.items);
      if (res.items.length === 1) {
        setActiveId(res.items[0].id);
      }
    }
  };

  const handleOpenFolder = async () => {
    const res = await window.genetta.pickLocalMediaFolder();
    if (res.ok && res.items && res.items.length > 0) {
      appendItems(res.items);
      if (!activeId) setActiveId(res.items[0].id);
    }
  };

  const handleLoadSubtitle = async () => {
    const res = await window.genetta.pickLocalSubtitle();
    if (res.ok && res.vttText) {
      setSubtitleName(res.name ?? 'Subtitle');
      setSubtitleCues(parseWebVttCues(res.vttText));
      setSubtitleOffsetSec(0);
      setActiveSubKey('external');
      setSubExtractError(null);
      setLastDownloadedSub(null);
      setSubSavedMessage(null);
      disableAllNativeTextTracks();
    }
  };

  const disableAllNativeTextTracks = () => {
    const el = mediaRef.current;
    if (el && el instanceof HTMLVideoElement && el.textTracks) {
      for (let i = 0; i < el.textTracks.length; i++) {
        el.textTracks[i].mode = 'disabled';
      }
    }
  };

  const handleSelectNativeAudioTrack = (targetIdx: number) => {
    const el = mediaRef.current;
    if (!el || !(el instanceof HTMLVideoElement)) return;
    const list = (el as unknown as { audioTracks?: ChromiumAudioTrackList }).audioTracks;
    if (!list || targetIdx < 0 || targetIdx >= list.length) return;
    for (let i = 0; i < list.length; i++) {
      list[i].enabled = i === targetIdx;
    }
    setActiveNativeAudioIdx(targetIdx);
    // Nudge playback cursor so Chromium immediately switches audio buffers
    const pos = el.currentTime;
    try {
      el.currentTime = pos;
    } catch {
      // Ignore if media isn't seekable yet
    }
  };

  const handleSelectOffSubtitle = () => {
    setSubtitleName(null);
    setSubtitleCues([]);
    setActiveSubKey('off');
    setSubExtractError(null);
    setLastDownloadedSub(null);
    setSubSavedMessage(null);
    disableAllNativeTextTracks();
  };

  const handleSelectEmbeddedSubtitle = async (track: LocalEmbeddedSubtitleTrack) => {
    if (!activeItem || !track.extractable || extractingSubIdx !== null) return;
    setExtractingSubIdx(track.streamIndex);
    setSubExtractError(null);
    setSubSavedMessage(null);
    setLastDownloadedSub(null);
    try {
      const res = await window.genetta.extractLocalSubtitle(
        activeItem.id,
        track.streamIndex,
      );
      if (res.ok && res.vttText) {
        disableAllNativeTextTracks();
        setSubtitleName(formatEmbeddedSubLabel(track, track.subOrder));
        setSubtitleCues(parseWebVttCues(res.vttText));
        setSubtitleOffsetSec(0);
        setActiveSubKey(`emb-${track.streamIndex}`);
      } else {
        setSubExtractError(t('local.extractFailed'));
      }
    } finally {
      setExtractingSubIdx(null);
    }
  };

  const handleSelectNativeTextTrack = (index: number, label: string) => {
    const el = mediaRef.current;
    if (!el || !(el instanceof HTMLVideoElement) || !el.textTracks) return;
    setSubtitleCues([]);
    setSubtitleName(label);
    setActiveSubKey(`native-${index}`);
    setLastDownloadedSub(null);
    setSubSavedMessage(null);
    for (let i = 0; i < el.textTracks.length; i++) {
      el.textTracks[i].mode = i === index ? 'showing' : 'disabled';
    }
  };

  const mapSubtitleApiError = (err?: string): string => {
    if (err === 'missing-key') return t('local.subErrorMissingKey');
    if (err === 'invalid-key') return t('local.subErrorInvalidKey');
    if (err === 'rate-limited') return t('local.subErrorRateLimit');
    return t('local.subErrorNetwork');
  };

  const handleSearchOnlineSubtitles = async () => {
    if (!activeItem || subSearching) return;
    setSubSearching(true);
    setSubSearchError(null);
    setSubSavedMessage(null);
    try {
      const res = await window.genetta.searchOnlineSubtitles({
        token: activeItem.id,
        query: subSearchQuery.trim(),
        language: subSearchLang,
      });
      if (!res.ok) {
        setSubSearchResults(null);
        setSubSearchError(mapSubtitleApiError(res.error));
        return;
      }
      setSubSearchResults(res.results ?? []);
    } finally {
      setSubSearching(false);
    }
  };

  const handleDownloadOnlineSubtitle = async (item: OnlineSubtitleResult) => {
    if (downloadingSubId !== null) return;
    setDownloadingSubId(item.fileId);
    setSubSearchError(null);
    setSubSavedMessage(null);
    try {
      const res = await window.genetta.downloadOnlineSubtitle(item.fileId);
      if (!res.ok || !res.vttText) {
        setSubSearchError(mapSubtitleApiError(res.error));
        return;
      }
      disableAllNativeTextTracks();
      setSubtitleName(res.name ?? item.fileName);
      setSubtitleCues(parseWebVttCues(res.vttText));
      setSubtitleOffsetSec(0);
      setActiveSubKey(`online-${item.fileId}`);
      if (typeof res.remaining === 'number') setSubRemaining(res.remaining);
      if (res.rawText) {
        setLastDownloadedSub({ rawText: res.rawText, language: item.language || subSearchLang });
      }
    } finally {
      setDownloadingSubId(null);
    }
  };

  const handleSaveDownloadedSubtitle = async () => {
    if (!activeItem || !lastDownloadedSub) return;
    const res = await window.genetta.saveLocalSubtitle({
      token: activeItem.id,
      rawText: lastDownloadedSub.rawText,
      language: lastDownloadedSub.language === 'all' ? undefined : lastDownloadedSub.language,
    });
    if (res.ok && res.savedName) {
      setSubSavedMessage(t('local.subSavedOk', { name: res.savedName }));
      setLastDownloadedSub(null);
    }
  };

  const stepItem = useCallback(
    (delta: number) => {
      if (queue.length === 0) return;
      const idx = queue.findIndex((x) => x.id === activeId);
      const nextIdx =
        idx === -1 ? 0 : (idx + delta + queue.length) % queue.length;
      setActiveId(queue[nextIdx].id);
    },
    [queue, activeId],
  );

  const togglePlay = () => {
    const el = mediaRef.current;
    if (!el || !activeItem) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };

  const seekBy = (delta: number) => {
    const el = mediaRef.current;
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
    el.currentTime = Math.max(0, Math.min(el.duration, el.currentTime + delta));
  };

  const toggleMute = () => {
    const el = mediaRef.current;
    if (!el) return;
    el.muted = !el.muted;
  };

  const handleVolumeChange = (next: number) => {
    const el = mediaRef.current;
    if (!el) return;
    el.volume = next;
    el.muted = next === 0;
    setVolume(next);
  };

  const handleRateChange = (rate: number) => {
    setPlaybackRate(rate);
    if (mediaRef.current) mediaRef.current.playbackRate = rate;
  };

  const updateFilter = (next: ImageFilterProfile) => {
    setImageFilter(next);
    void window.genetta.setLocalMediaFilter(next);
  };

  useEffect(() => {
    const stepBarButtons = (delta: -1 | 1) => {
      const selector = isPip
        ? '.pip-bar button:not(:disabled)'
        : isFullscreen
          ? '.livetv-ytbar button:not(:disabled)'
          : '.livetv-topbar button:not(:disabled)';
      const btns = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
        (el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        },
      );
      if (btns.length === 0) return;
      const active = document.activeElement as HTMLElement | null;
      const idx = active ? btns.indexOf(active) : -1;
      const next =
        idx === -1
          ? delta === 1
            ? 0
            : btns.length - 1
          : (idx + delta + btns.length) % btns.length;
      btns[next].focus();
    };

    const onActivity = () => bumpControls();
    const onGamepad = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      bumpControls();
      if (action === 'back') {
        if (openMenu !== 'none') setOpenMenu('none');
        else if (isFullscreen) onToggleFullscreen();
        else if (isPip) onSetPip(false);
        else onClose();
      } else if (action === 'menu' || action === 'toggle-panel') {
        if (!isPip) setOpenMenu((prev) => (prev === 'panel' ? 'none' : 'panel'));
      } else if (action === 'prev-tab' || action === 'next-tab') {
        if (isPip) {
          stepBarButtons(action === 'next-tab' ? 1 : -1);
          return;
        }
        if (openMenu === 'queue') {
          if (action === 'next-tab') setOpenMenu('panel');
          else {
            setOpenMenu('none');
            window.setTimeout(() => stepBarButtons(-1), 30);
          }
        } else if (openMenu === 'panel') {
          if (action === 'prev-tab') setOpenMenu('queue');
          else {
            setOpenMenu('none');
            window.setTimeout(() => stepBarButtons(1), 30);
          }
        } else {
          stepBarButtons(action === 'next-tab' ? 1 : -1);
        }
      }
    };
    window.addEventListener('genetta:livetv-activity', onActivity);
    window.addEventListener('genetta:livetv-gamepad', onGamepad);
    return () => {
      window.removeEventListener('genetta:livetv-activity', onActivity);
      window.removeEventListener('genetta:livetv-gamepad', onGamepad);
    };
  }, [openMenu, isFullscreen, isPip, onSetPip, onToggleFullscreen, onClose, bumpControls]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
        if (e.key === 'Escape') {
          e.preventDefault();
          (target as HTMLElement).blur();
          if (openMenu !== 'none') setOpenMenu('none');
        }
        return;
      }
      bumpControls();
      if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-10);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekBy(10);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMute();
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setOpenMenu((prev) => (prev === 'panel' ? 'none' : 'panel'));
      } else if (e.key === 'q' || e.key === 'Q' || e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setOpenMenu((prev) => (prev === 'queue' ? 'none' : 'queue'));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (openMenu !== 'none') setOpenMenu('none');
        else if (isFullscreen) onToggleFullscreen();
        else if (isPip) onSetPip(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const useSharp = imageFilter.sharpness > 0.005;
  const useGamma = Math.abs(imageFilter.gamma - 1) >= 0.005;
  const useWarmth = Math.abs(imageFilter.warmth) >= 0.005;
  const useSvg = useSharp || useGamma || useWarmth;
  const svgFilterId = `__genetta_local_fx_${Math.round(imageFilter.gamma * 100)}_${Math.round((imageFilter.warmth + 1) * 100)}_${Math.round(imageFilter.sharpness * 100)}`;
  const gammaExp = Number((1 / Math.max(0.6, Math.min(1.4, imageFilter.gamma))).toFixed(4));
  const wVal = Math.max(-1, Math.min(1, imageFilter.warmth));
  const wR = Number((wVal >= 0 ? 1 + wVal * 0.2 : 1 + wVal * 0.24).toFixed(4));
  const wG = Number((wVal >= 0 ? 1 - wVal * 0.02 : 1 + wVal * 0.04).toFixed(4));
  const wB = Number((wVal >= 0 ? 1 - wVal * 0.42 : 1 - wVal * 0.22).toFixed(4));
  const warmMatrix = `${wR} 0 0 0 0  0 ${wG} 0 0 0  0 0 ${wB} 0 0  0 0 0 1 0`;
  const sharpS = Number((imageFilter.sharpness * 1.1).toFixed(4));
  const sharpCenter = Number((1 + 4 * sharpS).toFixed(4));
  const sharpNeg = Number((-sharpS).toFixed(4));
  const sharpMatrix = `0 ${sharpNeg} 0 ${sharpNeg} ${sharpCenter} ${sharpNeg} 0 ${sharpNeg} 0`;

  const videoFilterCss = useMemo(() => {
    const parts: string[] = [];
    if (Math.abs(imageFilter.brightness - 1) >= 0.005) {
      parts.push(`brightness(${imageFilter.brightness.toFixed(2)})`);
    }
    if (Math.abs(imageFilter.contrast - 1) >= 0.005) {
      parts.push(`contrast(${imageFilter.contrast.toFixed(2)})`);
    }
    if (Math.abs(imageFilter.saturate - 1) >= 0.005) {
      parts.push(`saturate(${imageFilter.saturate.toFixed(2)})`);
    }
    if (useSvg) {
      parts.push(`url(#${svgFilterId})`);
    }
    return parts.length > 0 ? parts.join(' ') : undefined;
  }, [imageFilter.brightness, imageFilter.contrast, imageFilter.saturate, useSvg, svgFilterId]);

  if (queue.length === 0) {
    return (
      <div className="centered-screen">
        <div className="livetv-empty">
          <div className="row-inline">
            <button type="button" className="livetv-back-btn" onClick={onClose}>
              ← {t('m3u.backHome')}
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h1 className="hero-title">{t('local.emptyTitle')}</h1>
            <p className="muted-text">{t('local.emptyBody')}</p>
          </div>
          <div className="row-inline">
            <button type="button" className="primary" onClick={() => void handleOpenFiles()}>
              {t('local.openFiles')}
            </button>
            <button type="button" onClick={() => void handleOpenFolder()}>
              {t('local.openFolder')}
            </button>
          </div>
          <p className="field-hint">{t('local.formatsHint')}</p>
        </div>
      </div>
    );
  }

  const showOsd = Boolean(
    activeItem &&
      !isPip &&
      (activeItem.kind === 'audio' || controlsVisible || paused),
  );
  const hideCursor = Boolean(
    activeItem?.kind === 'video' &&
      openMenu === 'none' &&
      !paused &&
      !controlsVisible,
  );
  const progressPct =
    duration > 0 ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;

  return (
    <div
      className="livetv-shell"
      onMouseMove={bumpControls}
      onClick={bumpControls}
    >
      {useSvg && (
        <svg
          width="0"
          height="0"
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '-9999px',
            top: '-9999px',
            width: 0,
            height: 0,
            pointerEvents: 'none',
          }}
        >
          <defs>
            <filter
              id={svgFilterId}
              colorInterpolationFilters="sRGB"
              x="0%"
              y="0%"
              width="100%"
              height="100%"
            >
              {useGamma && (
                <feComponentTransfer>
                  <feFuncR type="gamma" exponent={gammaExp} />
                  <feFuncG type="gamma" exponent={gammaExp} />
                  <feFuncB type="gamma" exponent={gammaExp} />
                </feComponentTransfer>
              )}
              {useWarmth && <feColorMatrix type="matrix" values={warmMatrix} />}
              {useSharp && (
                <feConvolveMatrix
                  order="3"
                  edgeMode="duplicate"
                  preserveAlpha="true"
                  kernelMatrix={sharpMatrix}
                />
              )}
            </filter>
          </defs>
        </svg>
      )}

      {!isFullscreen && isPip && (
        <header className="pip-bar">
          <span className="pip-title" title={activeItem?.name}>
            {activeItem?.name ?? t('local.title')}
          </span>
          <div className="pip-actions">
            <button
              type="button"
              className="icon-btn pip-btn"
              title={t('controls.kbdPlayPause')}
              aria-label={t('controls.kbdPlayPause')}
              onClick={togglePlay}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="5 5 13 12 5 19 5 5" fill="currentColor" stroke="none" />
                <line x1="16" y1="6" x2="16" y2="18" />
                <line x1="20" y1="6" x2="20" y2="18" />
              </svg>
            </button>
            <button
              type="button"
              className="icon-btn pip-btn"
              title={t('web.pipExit')}
              aria-label={t('web.pipExit')}
              onClick={() => onSetPip(false)}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <rect x="11" y="11" width="7" height="5" rx="1" fill="currentColor" stroke="none" />
                <polyline points="8 12 5 9 8 9" />
                <line x1="5" y1="9" x2="10" y2="14" />
              </svg>
            </button>
            <button
              type="button"
              className="icon-btn pip-btn"
              title={t('web.fullscreen')}
              aria-label={t('web.fullscreen')}
              onClick={onToggleFullscreen}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="4 9 4 4 9 4" />
                <polyline points="20 9 20 4 15 4" />
                <polyline points="4 15 4 20 9 20" />
                <polyline points="20 15 20 20 15 20" />
              </svg>
            </button>
          </div>
        </header>
      )}

      {!isFullscreen && !isPip && (
        <header className="web-bar livetv-topbar">
          <div className="livetv-topbar-left">
            <button type="button" className="livetv-back-btn" onClick={onClose}>
              ← {t('m3u.backHome')}
            </button>
            <div className="livetv-topbar-title-wrap">
              <span className="livetv-topbar-title">
                {activeItem?.name ?? t('local.title')}
              </span>
              {activeItem && (
                <span className="livetv-topbar-meta">
                  {activeItem.ext} · {formatBytes(activeItem.sizeBytes)}
                  {duration > 0 ? ` · ${formatTime(currentTime)} / ${formatTime(duration)}` : ''}
                </span>
              )}
            </div>
          </div>

          <div className="livetv-topbar-right">
            <button
              type="button"
              className={`web-nav-btn ${openMenu === 'queue' ? 'option-active' : ''}`}
              onClick={() => setOpenMenu((prev) => (prev === 'queue' ? 'none' : 'queue'))}
            >
              {t('local.queue')} ({queue.length})
            </button>
            <button
              type="button"
              className={`web-nav-btn ${openMenu === 'panel' ? 'option-active' : ''}`}
              onClick={() => setOpenMenu((prev) => (prev === 'panel' ? 'none' : 'panel'))}
            >
              {t('media.panelTitle')}
            </button>
            {!isGamingMode && activeItem?.kind === 'video' && (
              <button
                type="button"
                className="web-nav-btn"
                onClick={() => onSetPip(true)}
              >
                {t('web.pip')}
              </button>
            )}
            <button type="button" className="web-nav-btn" onClick={onToggleFullscreen}>
              {t('web.fullscreen')}
            </button>
          </div>
        </header>
      )}

      <div className="livetv-body">
        {openMenu === 'queue' && !isPip && (
          <aside className="livetv-drawer" aria-label={t('local.queue')}>
            <div className="livetv-menu-header">
              <strong>{t('local.queue')}</strong>
              <div className="row-inline">
                {gamepadConnected && (
                  <span className="gamepad-hint-pill" title={t('controls.l1r1SwitchHint')}>
                    L1 / R1
                  </span>
                )}
                <button
                  type="button"
                  className="icon-btn"
                  title={t('common.close')}
                  aria-label={t('common.close')}
                  onClick={() => setOpenMenu('none')}
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="livetv-filters">
              <div className="row-inline">
                <button
                  type="button"
                  className="primary"
                  style={{ flex: 1 }}
                  onClick={() => void handleOpenFiles()}
                >
                  + {t('local.openFiles')}
                </button>
                <button type="button" onClick={() => void handleOpenFolder()}>
                  + {t('local.openFolder')}
                </button>
              </div>
              <input
                type="search"
                className="livetv-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('m3u.searchPlaceholder')}
                aria-label={t('m3u.searchPlaceholder')}
              />
              <span className="field-hint">
                {t('local.itemsCount', { count: filteredQueue.length })}
              </span>
            </div>

            <div className="livetv-channel-list">
              {filteredQueue.length === 0 ? (
                <p className="field-hint" style={{ padding: '12px' }}>
                  {t('local.noFiles')}
                </p>
              ) : (
                filteredQueue.map((item) => {
                  const isActive = item.id === activeId;
                  return (
                    <div
                      key={item.id}
                      className={`livetv-channel-row ${isActive ? 'active' : ''}`}
                    >
                      <button
                        type="button"
                        className="livetv-channel-btn"
                        title={item.name}
                        onClick={() => setActiveId(item.id)}
                      >
                        <span className="livetv-monogram" aria-hidden="true">
                          {item.kind === 'audio' ? '♪' : item.ext.slice(0, 3)}
                        </span>
                        <span className="livetv-channel-text">
                          <span className="livetv-channel-name">{item.name}</span>
                          <span className="livetv-channel-group">
                            {item.ext} · {formatBytes(item.sizeBytes)}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        title={t('common.delete')}
                        aria-label={t('common.delete')}
                        onClick={() => {
                          setQueue((prev) => {
                            const next = prev.filter((x) => x.id !== item.id);
                            if (activeId === item.id) {
                              setActiveId(next[0]?.id ?? null);
                            }
                            return next;
                          });
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}

        <main className={`livetv-stage ${hideCursor ? 'cursor-hidden' : ''}`}>
          {activeItem?.kind === 'video' ? (
            <video
              key={activeItem.id}
              ref={(el) => {
                mediaRef.current = el;
              }}
              src={activeItem.mediaUrl}
              className="livetv-video"
              style={{
                ...(videoFilterCss ? { filter: videoFilterCss } : {}),
                objectFit:
                  imageFilter.fitMode === 'cover' || imageFilter.fitMode === 'fill'
                    ? imageFilter.fitMode
                    : 'contain',
                ...(imageFilter.fitMode === 'zoom219'
                  ? { transform: 'scale(1.33)', transformOrigin: 'center center' }
                  : {}),
              }}
              playsInline
              onClick={togglePlay}
              onDoubleClick={onToggleFullscreen}
              onPlay={() => {
                setPaused(false);
                void window.genetta.setLocalMediaPlaying(true);
              }}
              onPause={() => {
                setPaused(true);
                void window.genetta.setLocalMediaPlaying(false);
              }}
              onEnded={() => {
                setPaused(true);
                void window.genetta.setLocalMediaPlaying(false);
                if (queue.length > 1) stepItem(1);
              }}
              onError={() => setPlayError(t('local.errorPlay'))}
              onVolumeChange={(e) => {
                setMuted(e.currentTarget.muted);
                setVolume(e.currentTarget.volume);
              }}
              onTimeUpdate={(e) => {
                setCurrentTime(e.currentTarget.currentTime || 0);
                if (Number.isFinite(e.currentTarget.duration)) {
                  setDuration(e.currentTarget.duration);
                }
              }}
              onLoadedMetadata={(e) => {
                const videoEl = e.currentTarget;
                if (Number.isFinite(videoEl.duration)) {
                  setDuration(videoEl.duration);
                }
                const aList = (
                  videoEl as unknown as { audioTracks?: ChromiumAudioTrackList }
                ).audioTracks;
                if (aList && aList.length > 0) {
                  const mapped: Array<{
                    index: number;
                    label: string;
                    language: string;
                    enabled: boolean;
                  }> = [];
                  let enabledIdx = 0;
                  for (let i = 0; i < aList.length; i++) {
                    const tr = aList[i];
                    if (tr.enabled) enabledIdx = i;
                    mapped.push({
                      index: i,
                      label: tr.label || '',
                      language: tr.language || '',
                      enabled: tr.enabled,
                    });
                  }
                  setNativeAudioTracks(mapped);
                  setActiveNativeAudioIdx(enabledIdx);
                } else {
                  setNativeAudioTracks([]);
                }
                if (videoEl.textTracks && videoEl.textTracks.length > 0) {
                  const tMapped: Array<{ index: number; label: string; language: string }> = [];
                  for (let i = 0; i < videoEl.textTracks.length; i++) {
                    const tr = videoEl.textTracks[i];
                    tr.mode = 'disabled';
                    tMapped.push({
                      index: i,
                      label: tr.label || `Track ${i + 1}`,
                      language: tr.language || '',
                    });
                  }
                  setNativeTextTracks(tMapped);
                } else {
                  setNativeTextTracks([]);
                }
              }}
            />
          ) : activeItem ? (
            <div className="local-audio-stage">
              <div className="local-audio-disc" aria-hidden="true">
                ♪
              </div>
              <h2 className="local-audio-title">{activeItem.name}</h2>
              <span className="field-hint">
                {activeItem.ext} · {formatBytes(activeItem.sizeBytes)}
              </span>
              <audio
                key={activeItem.id}
                ref={(el) => {
                  mediaRef.current = el;
                }}
                src={activeItem.mediaUrl}
                onPlay={() => {
                  setPaused(false);
                  void window.genetta.setLocalMediaPlaying(true);
                }}
                onPause={() => {
                  setPaused(true);
                  void window.genetta.setLocalMediaPlaying(false);
                }}
                onEnded={() => {
                  setPaused(true);
                  void window.genetta.setLocalMediaPlaying(false);
                  if (queue.length > 1) stepItem(1);
                }}
                onError={() => setPlayError(t('local.errorPlay'))}
                onVolumeChange={(e) => {
                  setMuted(e.currentTarget.muted);
                  setVolume(e.currentTarget.volume);
                }}
                onTimeUpdate={(e) => {
                  setCurrentTime(e.currentTarget.currentTime || 0);
                  if (Number.isFinite(e.currentTarget.duration)) {
                    setDuration(e.currentTarget.duration);
                  }
                }}
                onLoadedMetadata={(e) => {
                  if (Number.isFinite(e.currentTarget.duration)) {
                    setDuration(e.currentTarget.duration);
                  }
                }}
              />
            </div>
          ) : null}

          {subtitleLines.length > 0 && activeItem?.kind === 'video' && (
            <div className={`livetv-subtitles ${showOsd ? 'above-osd' : ''}`} aria-live="off">
              {subtitleLines.map((line, i) => (
                <span key={`${i}-${line}`} className="livetv-subtitle-line">
                  {line}
                </span>
              ))}
            </div>
          )}

          {playError && (
            <div className="livetv-overlay-msg">
              <p className="field-error">{playError}</p>
            </div>
          )}

          {activeItem && !isPip && (
            <div
              className={`livetv-ytbar ${showOsd ? '' : 'hidden'}`}
              onMouseEnter={() => {
                osdHoveredRef.current = true;
                bumpControls();
              }}
              onMouseLeave={() => {
                osdHoveredRef.current = false;
                bumpControls();
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {duration > 0 && (
                <div
                  className="livetv-yt-seek"
                  role="slider"
                  aria-label="Seek"
                  aria-valuemin={0}
                  aria-valuemax={Math.floor(duration)}
                  aria-valuenow={Math.floor(currentTime)}
                  tabIndex={0}
                  onClick={(e) => {
                    const el = mediaRef.current;
                    if (!el || !duration) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    el.currentTime = pct * duration;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      e.stopPropagation();
                      seekBy(-10);
                    } else if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      e.stopPropagation();
                      seekBy(10);
                    }
                  }}
                >
                  <div
                    className="livetv-yt-seek-fill"
                    style={{ width: `${progressPct.toFixed(2)}%` }}
                  />
                </div>
              )}
              <div className="livetv-yt-row">
                <div className="livetv-yt-group">
                  <button
                    type="button"
                    className="livetv-yt-btn"
                    title={t('m3u.prevChannel')}
                    aria-label={t('m3u.prevChannel')}
                    onClick={() => stepItem(-1)}
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                      <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="livetv-yt-btn"
                    title={paused ? t('media.play') : t('media.pause')}
                    aria-label={paused ? t('media.play') : t('media.pause')}
                    onClick={togglePlay}
                  >
                    {paused ? (
                      <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
                        <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                      </svg>
                    )}
                  </button>
                  <button
                    type="button"
                    className="livetv-yt-btn"
                    title={t('m3u.nextChannel')}
                    aria-label={t('m3u.nextChannel')}
                    onClick={() => stepItem(1)}
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                      <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="livetv-yt-btn"
                    title={muted ? t('audio.unmute') : t('audio.mute')}
                    aria-label={muted ? t('audio.unmute') : t('audio.mute')}
                    onClick={toggleMute}
                  >
                    {muted || volume === 0 ? (
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                        <line x1="23" y1="9" x2="17" y2="15" />
                        <line x1="17" y1="9" x2="23" y2="15" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                      </svg>
                    )}
                  </button>
                  <input
                    type="range"
                    className="livetv-yt-vol"
                    min={0}
                    max={1}
                    step={0.05}
                    aria-label={t('media.volume')}
                    value={muted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  />
                  <span className="livetv-yt-time">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>

                <div className="livetv-yt-group">
                  <button
                    type="button"
                    className={`livetv-yt-btn ${openMenu === 'queue' ? 'active' : ''}`}
                    title={t('local.queue')}
                    aria-label={t('local.queue')}
                    onClick={() => setOpenMenu((prev) => (prev === 'queue' ? 'none' : 'queue'))}
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="8" y1="6" x2="21" y2="6" />
                      <line x1="8" y1="12" x2="21" y2="12" />
                      <line x1="8" y1="18" x2="21" y2="18" />
                      <line x1="3" y1="6" x2="3.01" y2="6" />
                      <line x1="3" y1="12" x2="3.01" y2="12" />
                      <line x1="3" y1="18" x2="3.01" y2="18" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={`livetv-yt-btn ${openMenu === 'panel' ? 'active' : ''}`}
                    title={t('media.panelTitle')}
                    aria-label={t('media.panelTitle')}
                    onClick={() => setOpenMenu((prev) => (prev === 'panel' ? 'none' : 'panel'))}
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="4" y1="21" x2="4" y2="14" />
                      <line x1="4" y1="10" x2="4" y2="3" />
                      <line x1="12" y1="21" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12" y2="3" />
                      <line x1="20" y1="21" x2="20" y2="16" />
                      <line x1="20" y1="12" x2="20" y2="3" />
                      <line x1="1" y1="14" x2="7" y2="14" />
                      <line x1="9" y1="8" x2="15" y2="8" />
                      <line x1="17" y1="16" x2="23" y2="16" />
                    </svg>
                  </button>
                  {!isGamingMode && activeItem.kind === 'video' && (
                    <button
                      type="button"
                      className="livetv-yt-btn"
                      title={t('web.pip')}
                      aria-label={t('web.pip')}
                      onClick={() => onSetPip(true)}
                    >
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="2" y="4" width="20" height="16" rx="2" />
                        <rect x="11" y="11" width="9" height="6" rx="1" fill="currentColor" stroke="none" />
                      </svg>
                    </button>
                  )}
                  <button
                    type="button"
                    className="livetv-yt-btn"
                    title={isFullscreen ? t('web.exitFullscreen') : t('web.fullscreen')}
                    aria-label={isFullscreen ? t('web.exitFullscreen') : t('web.fullscreen')}
                    onClick={onToggleFullscreen}
                  >
                    {isFullscreen ? (
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="4 14 10 14 10 20" />
                        <polyline points="20 10 14 10 14 4" />
                        <line x1="14" y1="10" x2="21" y2="3" />
                        <line x1="3" y1="21" x2="10" y2="14" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="15 3 21 3 21 9" />
                        <polyline points="9 21 3 21 3 15" />
                        <line x1="21" y1="3" x2="14" y2="10" />
                        <line x1="3" y1="21" x2="10" y2="14" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        {openMenu === 'panel' && !isPip && (
          <aside className="livetv-panel" aria-label={t('media.panelTitle')}>
            <div className="media-panel-header">
              <strong>{t('media.panelTitle')}</strong>
              <button
                type="button"
                className="icon-btn"
                title={t('common.close')}
                aria-label={t('common.close')}
                onClick={() => setOpenMenu('none')}
              >
                ✕
              </button>
            </div>

            <section className="media-section">
              <span className="section-title">{t('media.controls')}</span>
              <div className="option-row">
                <button type="button" onClick={() => seekBy(-10)}>-10s</button>
                <button type="button" className="primary" onClick={togglePlay}>
                  {paused ? t('media.play') : t('media.pause')}
                </button>
                <button type="button" onClick={() => seekBy(10)}>+10s</button>
              </div>
              <div className="slider-field">
                <span className="field-hint">{t('media.speed')}</span>
                <div className="speed-row">
                  {SPEED_OPTIONS.map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      className={Math.abs(playbackRate - rate) < 0.01 ? 'option-active' : ''}
                      onClick={() => handleRateChange(rate)}
                    >
                      {rate}×
                    </button>
                  ))}
                </div>
              </div>
              <div className="slider-field">
                <div className="slider-label">
                  <span>{t('media.audioBoost')}</span>
                  <span className="field-hint">{Math.round(audioBoost * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={2}
                  step={0.1}
                  value={audioBoost}
                  onChange={(e) => setAudioBoost(Number(e.target.value))}
                />
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={audioNightMode}
                  onChange={(e) => setAudioNightMode(e.target.checked)}
                />
                <span>{t('media.audioNightMode')}</span>
              </label>
            </section>

            {activeItem?.kind === 'video' && (
              <>
                {(nativeAudioTracks.length > 1 ||
                  (probeResult && probeResult.audioTracks.length > 1)) && (
                  <section className="media-section">
                    <span className="section-title">{t('local.audioTracks')}</span>
                    <div className="local-track-list">
                      {probeResult && probeResult.audioTracks.length > 1
                        ? probeResult.audioTracks.map((track, idx) => {
                            const hasNative = idx < nativeAudioTracks.length;
                            const isActive = hasNative && activeNativeAudioIdx === idx;
                            const canSelect = hasNative && track.chromiumSupported;
                            return (
                              <button
                                key={track.streamIndex}
                                type="button"
                                className={`local-track-btn ${isActive ? 'option-active' : ''}`}
                                disabled={!canSelect}
                                onClick={() => handleSelectNativeAudioTrack(idx)}
                              >
                                <span>{formatEmbeddedAudioLabel(track, idx)}</span>
                                {!track.chromiumSupported && (
                                  <span className="field-hint">
                                    {t('local.audioUnsupported')}
                                  </span>
                                )}
                              </button>
                            );
                          })
                        : nativeAudioTracks.map((track) => (
                            <button
                              key={track.index}
                              type="button"
                              className={`local-track-btn ${activeNativeAudioIdx === track.index ? 'option-active' : ''}`}
                              onClick={() => handleSelectNativeAudioTrack(track.index)}
                            >
                              <span>
                                {[
                                  track.language ? track.language.toUpperCase() : '',
                                  track.label || `#${track.index + 1}`,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </button>
                          ))}
                    </div>
                  </section>
                )}

                <section className="media-section">
                  <div className="slider-label">
                    <span className="section-title">{t('m3u.subtitles')}</span>
                    {subtitleName && (
                      <button
                        type="button"
                        className="tab-item-main"
                        onClick={handleSelectOffSubtitle}
                      >
                        {t('m3u.subtitlesOff')}
                      </button>
                    )}
                  </div>

                  {((probeResult && probeResult.subtitleTracks.length > 0) ||
                    nativeTextTracks.length > 0 ||
                    activeItem.autoSubtitleVtt) && (
                    <div className="local-track-list">
                      <button
                        type="button"
                        className={`local-track-btn ${activeSubKey === 'off' ? 'option-active' : ''}`}
                        onClick={handleSelectOffSubtitle}
                      >
                        <span>{t('m3u.subtitlesOff')}</span>
                      </button>
                      {activeItem.autoSubtitleVtt && (
                        <button
                          type="button"
                          className={`local-track-btn ${activeSubKey === 'auto' ? 'option-active' : ''}`}
                          onClick={() => {
                            disableAllNativeTextTracks();
                            setSubtitleName(activeItem.autoSubtitleName ?? 'Subtitle');
                            setSubtitleCues(parseWebVttCues(activeItem.autoSubtitleVtt!));
                            setSubtitleOffsetSec(0);
                            setActiveSubKey('auto');
                            setSubExtractError(null);
                          }}
                        >
                          <span>{activeItem.autoSubtitleName ?? 'Subtitle'}</span>
                        </button>
                      )}
                      {probeResult && probeResult.subtitleTracks.length > 0
                        ? probeResult.subtitleTracks.map((track) => {
                            const key = `emb-${track.streamIndex}`;
                            const isBusy = extractingSubIdx === track.streamIndex;
                            return (
                              <button
                                key={key}
                                type="button"
                                className={`local-track-btn ${activeSubKey === key ? 'option-active' : ''}`}
                                disabled={!track.extractable || extractingSubIdx !== null}
                                onClick={() => {
                                  void handleSelectEmbeddedSubtitle(track);
                                }}
                              >
                                <span>
                                  {isBusy
                                    ? t('local.extractingSubtitle')
                                    : formatEmbeddedSubLabel(track, track.subOrder)}
                                </span>
                                {!track.extractable && (
                                  <span className="field-hint">
                                    {t('local.bitmapSubUnsupported')}
                                  </span>
                                )}
                              </button>
                            );
                          })
                        : nativeTextTracks.map((track) => {
                            const key = `native-${track.index}`;
                            const label = [
                              track.language ? track.language.toUpperCase() : '',
                              track.label,
                            ]
                              .filter(Boolean)
                              .join(' · ');
                            return (
                              <button
                                key={key}
                                type="button"
                                className={`local-track-btn ${activeSubKey === key ? 'option-active' : ''}`}
                                onClick={() => handleSelectNativeTextTrack(track.index, label)}
                              >
                                <span>{label}</span>
                              </button>
                            );
                          })}
                    </div>
                  )}

                  {subExtractError && <span className="field-error">{subExtractError}</span>}

                  <div className="row-inline" style={{ flexWrap: 'wrap' }}>
                    <button type="button" onClick={() => void handleLoadSubtitle()}>
                      {t('local.loadSubtitle')}
                    </button>
                    <button
                      type="button"
                      className={subSearchOpen ? 'option-active' : ''}
                      onClick={() => setSubSearchOpen((prev) => !prev)}
                    >
                      {t('local.searchSubtitlesOnline')}
                    </button>
                  </div>

                  {subSearchOpen && (
                    <div className="local-sub-search-box">
                      <input
                        type="search"
                        value={subSearchQuery}
                        onChange={(e) => setSubSearchQuery(e.target.value)}
                        placeholder={t('local.subQueryPlaceholder')}
                        aria-label={t('local.subQueryPlaceholder')}
                      />
                      <select
                        value={subSearchLang}
                        aria-label={t('local.subLanguage')}
                        onChange={(e) => setSubSearchLang(e.target.value)}
                      >
                        {SUBTITLE_LANG_OPTIONS.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.code === 'all' ? t('local.subLanguageAll') : opt.label}
                          </option>
                        ))}
                      </select>
                      <div className="row-inline" style={{ flexWrap: 'wrap' }}>
                        {hasOpenSubtitlesApiKey && (
                          <button
                            type="button"
                            className="primary"
                            disabled={subSearching}
                            onClick={() => {
                              void handleSearchOnlineSubtitles();
                            }}
                          >
                            {subSearching ? t('local.subSearching') : t('local.subSearchBtn')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            void window.genetta.openSubtitleWebSearch(
                              subSearchQuery,
                              subSearchLang,
                            );
                          }}
                        >
                          {t('local.subSearchWeb')}
                        </button>
                      </div>
                      {!hasOpenSubtitlesApiKey && (
                        <span className="field-hint">{t('local.subErrorMissingKey')}</span>
                      )}
                      {subSearchError && <span className="field-error">{subSearchError}</span>}
                      {subRemaining !== null && (
                        <span className="field-hint">
                          {t('local.subRemaining', { count: subRemaining })}
                        </span>
                      )}
                      {subSearchResults && subSearchResults.length === 0 && (
                        <span className="field-hint">{t('local.subNoResults')}</span>
                      )}
                      {subSearchResults && subSearchResults.length > 0 && (
                        <div className="local-sub-results">
                          {subSearchResults.map((item) => (
                            <button
                              key={item.fileId}
                              type="button"
                              className={`local-sub-result-row ${activeSubKey === `online-${item.fileId}` ? 'option-active' : ''}`}
                              disabled={downloadingSubId !== null}
                              onClick={() => {
                                void handleDownloadOnlineSubtitle(item);
                              }}
                            >
                              <span className="local-sub-result-name" title={item.release || item.fileName}>
                                {downloadingSubId === item.fileId
                                  ? t('local.subDownloading')
                                  : item.release || item.fileName}
                              </span>
                              <span className="local-sub-result-meta">
                                {item.hashMatch && (
                                  <span className="local-sub-badge">{t('local.subExactMatch')}</span>
                                )}
                                <span>{item.language.toUpperCase()}</span>
                                <span>↓ {item.downloadCount}</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {subtitleName && (
                    <>
                      <span className="field-hint">{subtitleName}</span>
                      {lastDownloadedSub && (
                        <button
                          type="button"
                          onClick={() => {
                            void handleSaveDownloadedSubtitle();
                          }}
                        >
                          {t('local.subSaveNextToVideo')}
                        </button>
                      )}
                      {subSavedMessage && <span className="field-hint">{subSavedMessage}</span>}
                      <div className="slider-field">
                        <span className="field-hint">{t('m3u.subtitleSync')}</span>
                        <div className="subtitle-sync-row">
                          <button
                            type="button"
                            onClick={() =>
                              setSubtitleOffsetSec((p) =>
                                Math.max(-10, Number((p - 0.5).toFixed(1))),
                              )
                            }
                          >
                            -0.5s
                          </button>
                          <button
                            type="button"
                            className={`subtitle-sync-value ${Math.abs(subtitleOffsetSec) > 0.01 ? 'active' : ''}`}
                            onClick={() => setSubtitleOffsetSec(0)}
                          >
                            {subtitleOffsetSec > 0 ? '+' : ''}
                            {subtitleOffsetSec.toFixed(1)}s
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSubtitleOffsetSec((p) =>
                                Math.min(10, Number((p + 0.5).toFixed(1))),
                              )
                            }
                          >
                            +0.5s
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </section>

                <section className="media-section">
                  <div className="slider-label">
                    <span className="section-title">{t('media.filters')}</span>
                    <button
                      type="button"
                      className="tab-item-main"
                      onClick={() => updateFilter({ ...DEFAULT_IMAGE_FILTER })}
                    >
                      {t('media.reset')}
                    </button>
                  </div>

                  <div className="filter-preset-row">
                    {IMAGE_FILTER_PRESETS.map((preset) => {
                      const p = preset.filter;
                      const active =
                        Math.abs(imageFilter.brightness - p.brightness) < 0.01 &&
                        Math.abs(imageFilter.contrast - p.contrast) < 0.01 &&
                        Math.abs(imageFilter.saturate - p.saturate) < 0.01 &&
                        Math.abs(imageFilter.sharpness - p.sharpness) < 0.01 &&
                        Math.abs(imageFilter.gamma - p.gamma) < 0.01 &&
                        Math.abs(imageFilter.warmth - p.warmth) < 0.01;
                      const labelKey =
                        preset.id === 'standard'
                          ? 'media.presetStandard'
                          : preset.id === 'cinema'
                            ? 'media.presetCinema'
                            : preset.id === 'sports'
                              ? 'media.presetSports'
                              : preset.id === 'anime'
                                ? 'media.presetAnime'
                                : preset.id === 'night'
                                  ? 'media.presetNight'
                                  : 'media.presetDarkLift';
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          className={active ? 'option-active' : ''}
                          onClick={() => updateFilter({ ...p, fitMode: imageFilter.fitMode })}
                        >
                          {t(labelKey)}
                        </button>
                      );
                    })}
                  </div>

                  <div className="slider-field">
                    <div className="slider-label">
                      <span>{t('media.brightness')}</span>
                      <span className="field-hint">{Math.round(imageFilter.brightness * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.5}
                      step={0.02}
                      value={imageFilter.brightness}
                      onChange={(e) =>
                        updateFilter({ ...imageFilter, brightness: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="slider-field">
                    <div className="slider-label">
                      <span>{t('media.contrast')}</span>
                      <span className="field-hint">{Math.round(imageFilter.contrast * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.5}
                      step={0.02}
                      value={imageFilter.contrast}
                      onChange={(e) =>
                        updateFilter({ ...imageFilter, contrast: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="slider-field">
                    <div className="slider-label">
                      <span>{t('media.saturate')}</span>
                      <span className="field-hint">{Math.round(imageFilter.saturate * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={0.05}
                      value={imageFilter.saturate}
                      onChange={(e) =>
                        updateFilter({ ...imageFilter, saturate: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="slider-field">
                    <div className="slider-label">
                      <span>{t('media.sharpness')}</span>
                      <span className="field-hint">{Math.round(imageFilter.sharpness * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={imageFilter.sharpness}
                      onChange={(e) =>
                        updateFilter({ ...imageFilter, sharpness: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="slider-field">
                    <div className="slider-label">
                      <span>{t('media.gamma')}</span>
                      <span className="field-hint">{imageFilter.gamma.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.4}
                      step={0.02}
                      value={imageFilter.gamma}
                      onChange={(e) =>
                        updateFilter({ ...imageFilter, gamma: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="slider-field">
                    <div className="slider-label">
                      <span>{t('media.warmth')}</span>
                      <span className="field-hint">
                        {imageFilter.warmth > 0 ? '+' : ''}
                        {Math.round(imageFilter.warmth * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.05}
                      value={imageFilter.warmth}
                      onChange={(e) =>
                        updateFilter({ ...imageFilter, warmth: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="slider-field">
                    <span className="field-hint">{t('media.fitMode')}</span>
                    <div className="fit-mode-row">
                      {(['contain', 'cover', 'zoom219', 'fill'] as VideoFitMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          className={imageFilter.fitMode === mode ? 'option-active' : ''}
                          onClick={() => updateFilter({ ...imageFilter, fitMode: mode })}
                        >
                          {t(
                            mode === 'contain'
                              ? 'media.fitContain'
                              : mode === 'cover'
                                ? 'media.fitCover'
                                : mode === 'zoom219'
                                  ? 'media.fitZoom219'
                                  : 'media.fitFill',
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              </>
            )}

            <section className="media-section">
              <div className="slider-label">
                <span className="section-title">{t('media.sleepTimer')}</span>
                {sleepTimerEndsAt && (
                  <span className="field-hint">
                    {formatRemaining(sleepTimerEndsAt, nowMs)}
                  </span>
                )}
              </div>
              <div className="speed-row">
                {TIMER_OPTIONS.map((mins) => (
                  <button
                    key={mins ?? 'off'}
                    type="button"
                    className={mins === null && sleepTimerEndsAt === null ? 'option-active' : ''}
                    onClick={() => void window.genetta.setSleepTimer(mins)}
                  >
                    {mins === null ? t('media.timerOff') : `${mins}m`}
                  </button>
                ))}
              </div>
            </section>
          </aside>
        )}
      </div>
    </div>
  );
}
