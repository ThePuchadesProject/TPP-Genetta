import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_IMAGE_FILTER,
  type ImageFilterProfile,
  type LocalEmbeddedAudioTrack,
  type LocalEmbeddedSubtitleTrack,
  type LocalMediaItem,
  type LocalMediaProbeResult,
  type LocaleCode,
  type OnlineSubtitleResult,
} from '../../shared/types.js';
import {
  formatBytes,
  formatTime,
  getAudioContextCtor,
  getVideoAudioTracks,
  parseWebVttCues,
  type ParsedCue,
} from '../media/playerUtils';
import LocalPlayerPanel from './LocalPlayerPanel';
import LocalPlayerQueueDrawer from './LocalPlayerQueueDrawer';

type LocalPlayerViewProps = {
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

function buildTranscodedAudioUrl(
  token: string,
  streamIndex: number,
  startSeconds: number,
): string {
  const safeStart = Number.isFinite(startSeconds) && startSeconds > 0 ? startSeconds : 0;
  return `genetta-media://audio/${encodeURIComponent(token)}/${streamIndex}?t=${safeStart.toFixed(2)}`;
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

export default function LocalPlayerView({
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
  const [barHint, setBarHint] = useState<string | null>(null);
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
  const [transcodedStreamIndex, setTranscodedStreamIndex] = useState<number | null>(null);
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
  const [audioVoiceBoost, setAudioVoiceBoost] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const transcodedAudioRef = useRef<HTMLAudioElement | null>(null);
  const osdHoveredRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const pendingResumeSecRef = useRef<number | null>(null);
  const manualSubtitleLoadedRef = useRef(false);
  const lastProgressSaveAtRef = useRef(0);
  const audioGainRef = useRef<GainNode | null>(null);
  const audioCompRef = useRef<DynamicsCompressorNode | null>(null);
  const audioVoiceRef = useRef<BiquadFilterNode | null>(null);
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
      transcodedAudioRef.current?.pause();
      void window.genetta.setLocalMediaPlaying(false);
    });
    return () => {
      mounted = false;
      offSleep();
      transcodedAudioRef.current?.pause();
      transcodedAudioRef.current?.removeAttribute('src');
      void window.genetta.setLocalMediaPlaying(false);
      void window.genetta.setLocalMediaActive(false);
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        audioGainRef.current = null;
        audioCompRef.current = null;
        audioVoiceRef.current = null;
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
    const itemId = activeItem?.id ?? null;
    manualSubtitleLoadedRef.current = false;
    pendingResumeSecRef.current = null;
    lastProgressSaveAtRef.current = 0;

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
    setTranscodedStreamIndex(null);
    setNativeTextTracks([]);
    if (transcodedAudioRef.current) {
      transcodedAudioRef.current.pause();
      transcodedAudioRef.current.removeAttribute('src');
      transcodedAudioRef.current.load();
    }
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
    if (activeItem) {
      void window.genetta.probeLocalMedia(activeItem.id, profileLocale).then((res) => {
        if (cancelled) return;
        if (activeItem.kind === 'video') {
          setProbeResult({
            ffprobeAvailable: res.ffprobeAvailable,
            audioTracks: res.audioTracks,
            subtitleTracks: res.subtitleTracks,
          });
          const defaultTrack =
            res.audioTracks.find((track) => track.isDefault) ?? res.audioTracks[0] ?? null;
          if (defaultTrack && !defaultTrack.chromiumSupported) {
            // Chromium cannot decode AC-3/E-AC-3/DTS natively, so route audio via FFmpeg.
            setTranscodedStreamIndex(defaultTrack.streamIndex);
          }
          if (res.sidecarSubtitle && !manualSubtitleLoadedRef.current) {
            setSubtitleName(res.sidecarSubtitle.name);
            setSubtitleCues(parseWebVttCues(res.sidecarSubtitle.vttText));
            setActiveSubKey('auto');
          }
          const pq = res.parsedQuery;
          if (pq.isEpisode && pq.season && pq.episode) {
            setSubSearchQuery(
              `${pq.query} S${String(pq.season).padStart(2, '0')}E${String(pq.episode).padStart(2, '0')}`,
            );
          } else {
            setSubSearchQuery(pq.query || activeItem.name);
          }
        }
        if (typeof res.resumePositionSec === 'number' && res.resumePositionSec >= 10) {
          const mediaEl = mediaRef.current;
          if (mediaEl && mediaEl.readyState >= 1) {
            const safeMax =
              Number.isFinite(mediaEl.duration) && mediaEl.duration > 0
                ? mediaEl.duration * 0.95
                : res.resumePositionSec;
            if (res.resumePositionSec < safeMax || !Number.isFinite(mediaEl.duration)) {
              mediaEl.currentTime = res.resumePositionSec;
            }
          } else {
            pendingResumeSecRef.current = res.resumePositionSec;
          }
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
      if (itemId && mediaRef.current) {
        const cur = mediaRef.current.currentTime || 0;
        const dur = Number.isFinite(mediaRef.current.duration)
          ? mediaRef.current.duration
          : 0;
        if (cur >= 10) {
          void window.genetta.saveLocalMediaProgress(itemId, cur, dur);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.id]);

  // Sync the hidden FFmpeg audio element whenever transcoded playback is active.
  useEffect(() => {
    const videoEl = mediaRef.current;
    const audioEl = transcodedAudioRef.current;
    if (!videoEl || !audioEl || activeItem?.kind !== 'video') return;

    if (transcodedStreamIndex === null) {
      audioEl.pause();
      audioEl.removeAttribute('src');
      audioEl.load();
      videoEl.volume = volume;
      videoEl.muted = muted;
      return;
    }

    videoEl.muted = true;
    audioEl.volume = volume;
    audioEl.muted = muted;
    audioEl.playbackRate = playbackRate;
    audioEl.src = buildTranscodedAudioUrl(
      activeItem.id,
      transcodedStreamIndex,
      videoEl.currentTime || 0,
    );
    if (!videoEl.paused) {
      audioEl.play().catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.id, activeItem?.kind, transcodedStreamIndex]);

  // Lazy Web Audio graph for Boost (100%–200%), Voice Clarity, and Night Audio compression.
  useEffect(() => {
    const useTranscoded = activeItem?.kind === 'video' && transcodedStreamIndex !== null;
    const el = useTranscoded ? transcodedAudioRef.current : mediaRef.current;
    const needsFx = audioBoost > 1.01 || audioNightMode || audioVoiceBoost;
    if (!el || !activeItem) return;

    if (audioElConnectedRef.current !== el) {
      if (!needsFx) return;
      try {
        if (audioCtxRef.current) {
          void audioCtxRef.current.close().catch(() => {});
        }
        const AudioCtx = getAudioContextCtor();
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const src = ctx.createMediaElementSource(el);
        const voice = ctx.createBiquadFilter();
        voice.type = 'peaking';
        voice.frequency.value = 2500;
        voice.Q.value = 1.2;
        voice.gain.value = 0;
        const comp = ctx.createDynamicsCompressor();
        const gain = ctx.createGain();
        src.connect(voice);
        voice.connect(comp);
        comp.connect(gain);
        gain.connect(ctx.destination);
        audioCtxRef.current = ctx;
        audioSrcNodeRef.current = src;
        audioVoiceRef.current = voice;
        audioCompRef.current = comp;
        audioGainRef.current = gain;
        audioElConnectedRef.current = el;
      } catch {
        return;
      }
    }

    const ctx = audioCtxRef.current;
    const voice = audioVoiceRef.current;
    const comp = audioCompRef.current;
    const gain = audioGainRef.current;
    if (!ctx || !comp || !gain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (voice) {
      voice.gain.setTargetAtTime(audioVoiceBoost ? 5.5 : 0, ctx.currentTime, 0.04);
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
  }, [audioBoost, audioNightMode, audioVoiceBoost, activeItem?.id, activeItem?.kind, transcodedStreamIndex]);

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
      manualSubtitleLoadedRef.current = true;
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
    const list = getVideoAudioTracks(el);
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

  const handleSelectEmbeddedAudioTrack = (
    track: LocalEmbeddedAudioTrack,
    trackIndex: number,
  ) => {
    const hasNative = trackIndex < nativeAudioTracks.length;
    if (track.chromiumSupported && hasNative) {
      setTranscodedStreamIndex(null);
      handleSelectNativeAudioTrack(trackIndex);
      return;
    }
    setTranscodedStreamIndex(track.streamIndex);
  };

  const handleVideoSeeked = () => {
    const videoEl = mediaRef.current;
    const audioEl = transcodedAudioRef.current;
    if (!videoEl || !audioEl || !activeItem || transcodedStreamIndex === null) return;
    audioEl.src = buildTranscodedAudioUrl(
      activeItem.id,
      transcodedStreamIndex,
      videoEl.currentTime || 0,
    );
    audioEl.playbackRate = playbackRate;
    audioEl.volume = volume;
    audioEl.muted = muted;
    if (!videoEl.paused) {
      audioEl.play().catch(() => {});
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (transcodedStreamIndex !== null && transcodedAudioRef.current) {
      transcodedAudioRef.current.muted = nextMuted;
      if (mediaRef.current) mediaRef.current.muted = true;
      return;
    }
    if (mediaRef.current) mediaRef.current.muted = nextMuted;
  };

  const handleVolumeChange = (next: number) => {
    const nextMuted = next === 0;
    setVolume(next);
    setMuted(nextMuted);
    if (transcodedStreamIndex !== null && transcodedAudioRef.current) {
      transcodedAudioRef.current.volume = next;
      transcodedAudioRef.current.muted = nextMuted;
      if (mediaRef.current) mediaRef.current.muted = true;
      return;
    }
    if (mediaRef.current) {
      mediaRef.current.volume = next;
      mediaRef.current.muted = nextMuted;
    }
  };

  const handleRateChange = (rate: number) => {
    setPlaybackRate(rate);
    if (mediaRef.current) mediaRef.current.playbackRate = rate;
    if (transcodedAudioRef.current) transcodedAudioRef.current.playbackRate = rate;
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
  const useBlackLift = imageFilter.blackLift > 0.005;
  const useSvg = useSharp || useGamma || useWarmth || useBlackLift;
  const liftVal = Number(Math.max(0, Math.min(0.35, imageFilter.blackLift)).toFixed(4));
  const liftSlope = Number((1 - liftVal).toFixed(4));
  const svgFilterId = `__genetta_local_fx_${Math.round(imageFilter.gamma * 100)}_${Math.round((imageFilter.warmth + 1) * 100)}_${Math.round(imageFilter.sharpness * 100)}_${Math.round(liftVal * 100)}`;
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
            <button
              type="button"
              className="web-bar-icon-btn"
              data-bar-label={t('m3u.backHome')}
              title={t('m3u.backHome')}
              aria-label={t('m3u.backHome')}
              onClick={onClose}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 10.5L12 3l9 7.5" />
                <path d="M5 9.5V20h14V9.5" />
              </svg>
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
              {useBlackLift && (
                <feComponentTransfer>
                  <feFuncR type="linear" slope={liftSlope} intercept={liftVal} />
                  <feFuncG type="linear" slope={liftSlope} intercept={liftVal} />
                  <feFuncB type="linear" slope={liftSlope} intercept={liftVal} />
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
        <header
          className="web-bar livetv-topbar"
          onMouseOver={(e) => {
            const btn = (e.target as Element).closest?.('button[data-bar-label]');
            setBarHint(btn ? btn.getAttribute('data-bar-label') : null);
          }}
          onMouseLeave={() => setBarHint(null)}
          onFocusCapture={(e) => {
            const btn = (e.target as Element).closest?.('button[data-bar-label]');
            if (btn) setBarHint(btn.getAttribute('data-bar-label'));
          }}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setBarHint(null);
            }
          }}
        >
          <div className="livetv-topbar-left">
            <button
              type="button"
              className="web-bar-icon-btn"
              data-bar-label={t('m3u.backHome')}
              title={t('m3u.backHome')}
              aria-label={t('m3u.backHome')}
              onClick={onClose}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 10.5L12 3l9 7.5" />
                <path d="M5 9.5V20h14V9.5" />
              </svg>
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
            <span
              className={`web-bar-active-hint ${barHint ? 'visible' : ''}`}
              aria-hidden="true"
            >
              {barHint ?? ''}
            </span>
            <button
              type="button"
              className={`web-bar-icon-btn ${openMenu === 'queue' ? 'option-active' : ''}`}
              data-bar-label={`${t('local.queue')} (${queue.length})`}
              aria-label={`${t('local.queue')} (${queue.length})`}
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
              {queue.length > 0 && (
                <span className="web-bar-icon-badge" aria-hidden="true">
                  {queue.length > 99 ? '99+' : queue.length}
                </span>
              )}
            </button>
            <button
              type="button"
              className={`web-bar-icon-btn ${openMenu === 'panel' ? 'option-active' : ''}`}
              data-bar-label={t('media.panelTitle')}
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
            {!isGamingMode && activeItem?.kind === 'video' && (
              <button
                type="button"
                className="web-bar-icon-btn"
                data-bar-label={t('web.pip')}
                aria-label={t('web.pip')}
                onClick={() => onSetPip(true)}
              >
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <rect x="12" y="11" width="7" height="5" rx="1" fill="currentColor" stroke="none" />
                </svg>
              </button>
            )}
            <button
              type="button"
              className="web-bar-icon-btn"
              data-bar-label={t('web.fullscreen')}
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

      <div className="livetv-body">
        {openMenu === 'queue' && !isPip && (
          <LocalPlayerQueueDrawer
            t={t}
            gamepadConnected={gamepadConnected}
            searchQuery={searchQuery}
            filteredQueue={filteredQueue}
            activeId={activeId}
            onClose={() => setOpenMenu('none')}
            onOpenFiles={() => void handleOpenFiles()}
            onOpenFolder={() => void handleOpenFolder()}
            onChangeSearchQuery={setSearchQuery}
            onSelectItem={setActiveId}
            onRemoveItem={(itemId) => {
              setQueue((prev) => {
                const next = prev.filter((x) => x.id !== itemId);
                if (activeId === itemId) {
                  setActiveId(next[0]?.id ?? null);
                }
                return next;
              });
            }}
          />
        )}

        <main className={`livetv-stage ${hideCursor ? 'cursor-hidden' : ''}`}>
          {activeItem?.kind === 'video' ? (
            <>
              <video
                key={activeItem.id}
                crossOrigin="anonymous"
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
                if (transcodedStreamIndex !== null && transcodedAudioRef.current) {
                  transcodedAudioRef.current.play().catch(() => {});
                }
                void window.genetta.setLocalMediaPlaying(true);
              }}
              onPause={(e) => {
                setPaused(true);
                if (transcodedAudioRef.current) {
                  transcodedAudioRef.current.pause();
                }
                void window.genetta.setLocalMediaPlaying(false);
                if (activeItem) {
                  const cur = e.currentTarget.currentTime || 0;
                  const dur = Number.isFinite(e.currentTarget.duration)
                    ? e.currentTarget.duration
                    : 0;
                  void window.genetta.saveLocalMediaProgress(activeItem.id, cur, dur);
                }
              }}
              onSeeked={handleVideoSeeked}
              onEnded={(e) => {
                setPaused(true);
                if (transcodedAudioRef.current) {
                  transcodedAudioRef.current.pause();
                }
                void window.genetta.setLocalMediaPlaying(false);
                if (activeItem) {
                  const dur = Number.isFinite(e.currentTarget.duration)
                    ? e.currentTarget.duration
                    : 0;
                  void window.genetta.saveLocalMediaProgress(
                    activeItem.id,
                    dur || e.currentTarget.currentTime || 0,
                    dur,
                  );
                }
                if (queue.length > 1) stepItem(1);
              }}
              onError={() => setPlayError(t('local.errorPlay'))}
              onVolumeChange={(e) => {
                if (transcodedStreamIndex !== null) return;
                setMuted(e.currentTarget.muted);
                setVolume(e.currentTarget.volume);
              }}
              onTimeUpdate={(e) => {
                const cur = e.currentTarget.currentTime || 0;
                const dur = Number.isFinite(e.currentTarget.duration)
                  ? e.currentTarget.duration
                  : 0;
                setCurrentTime(cur);
                if (dur > 0) {
                  setDuration(dur);
                }
                if (activeItem && cur >= 10) {
                  const now = Date.now();
                  if (now - lastProgressSaveAtRef.current >= 10_000) {
                    lastProgressSaveAtRef.current = now;
                    void window.genetta.saveLocalMediaProgress(activeItem.id, cur, dur);
                  }
                }
              }}
              onLoadedMetadata={(e) => {
                const videoEl = e.currentTarget;
                if (Number.isFinite(videoEl.duration)) {
                  setDuration(videoEl.duration);
                }
                if (pendingResumeSecRef.current !== null) {
                  const targetSec = pendingResumeSecRef.current;
                  pendingResumeSecRef.current = null;
                  if (
                    !Number.isFinite(videoEl.duration) ||
                    targetSec < videoEl.duration * 0.95
                  ) {
                    videoEl.currentTime = targetSec;
                  }
                }
                const aList = getVideoAudioTracks(videoEl);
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
              <audio
                key={`tx-${activeItem.id}`}
                ref={transcodedAudioRef}
                crossOrigin="anonymous"
                preload="none"
                aria-hidden="true"
              />
            </>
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
                crossOrigin="anonymous"
                ref={(el) => {
                  mediaRef.current = el;
                }}
                src={activeItem.mediaUrl}
                onPlay={() => {
                  setPaused(false);
                  void window.genetta.setLocalMediaPlaying(true);
                }}
                onPause={(e) => {
                  setPaused(true);
                  void window.genetta.setLocalMediaPlaying(false);
                  if (activeItem) {
                    const cur = e.currentTarget.currentTime || 0;
                    const dur = Number.isFinite(e.currentTarget.duration)
                      ? e.currentTarget.duration
                      : 0;
                    void window.genetta.saveLocalMediaProgress(activeItem.id, cur, dur);
                  }
                }}
                onEnded={(e) => {
                  setPaused(true);
                  void window.genetta.setLocalMediaPlaying(false);
                  if (activeItem) {
                    const dur = Number.isFinite(e.currentTarget.duration)
                      ? e.currentTarget.duration
                      : 0;
                    void window.genetta.saveLocalMediaProgress(
                      activeItem.id,
                      dur || e.currentTarget.currentTime || 0,
                      dur,
                    );
                  }
                  if (queue.length > 1) stepItem(1);
                }}
                onError={() => setPlayError(t('local.errorPlay'))}
                onVolumeChange={(e) => {
                  setMuted(e.currentTarget.muted);
                  setVolume(e.currentTarget.volume);
                }}
                onTimeUpdate={(e) => {
                  const cur = e.currentTarget.currentTime || 0;
                  const dur = Number.isFinite(e.currentTarget.duration)
                    ? e.currentTarget.duration
                    : 0;
                  setCurrentTime(cur);
                  if (dur > 0) {
                    setDuration(dur);
                  }
                  if (activeItem && cur >= 10) {
                    const now = Date.now();
                    if (now - lastProgressSaveAtRef.current >= 10_000) {
                      lastProgressSaveAtRef.current = now;
                      void window.genetta.saveLocalMediaProgress(activeItem.id, cur, dur);
                    }
                  }
                }}
                onLoadedMetadata={(e) => {
                  const audioEl = e.currentTarget;
                  if (Number.isFinite(audioEl.duration)) {
                    setDuration(audioEl.duration);
                  }
                  if (pendingResumeSecRef.current !== null) {
                    const targetSec = pendingResumeSecRef.current;
                    pendingResumeSecRef.current = null;
                    if (
                      !Number.isFinite(audioEl.duration) ||
                      targetSec < audioEl.duration * 0.95
                    ) {
                      audioEl.currentTime = targetSec;
                    }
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
          <LocalPlayerPanel
            t={t}
            activeItem={activeItem}
            paused={paused}
            playbackRate={playbackRate}
            audioBoost={audioBoost}
            audioNightMode={audioNightMode}
            audioVoiceBoost={audioVoiceBoost}
            probeResult={probeResult}
            nativeAudioTracks={nativeAudioTracks}
            activeNativeAudioIdx={activeNativeAudioIdx}
            transcodedStreamIndex={transcodedStreamIndex}
            nativeTextTracks={nativeTextTracks}
            subtitleName={subtitleName}
            activeSubKey={activeSubKey}
            extractingSubIdx={extractingSubIdx}
            subExtractError={subExtractError}
            subSearchOpen={subSearchOpen}
            subSearchQuery={subSearchQuery}
            subSearchLang={subSearchLang}
            subSearching={subSearching}
            subSearchResults={subSearchResults}
            subSearchError={subSearchError}
            downloadingSubId={downloadingSubId}
            subRemaining={subRemaining}
            hasLastDownloadedSub={Boolean(lastDownloadedSub)}
            subSavedMessage={subSavedMessage}
            hasOpenSubtitlesApiKey={hasOpenSubtitlesApiKey}
            subtitleOffsetSec={subtitleOffsetSec}
            imageFilter={imageFilter}
            sleepTimerEndsAt={sleepTimerEndsAt}
            nowMs={nowMs}
            formatEmbeddedAudioLabel={formatEmbeddedAudioLabel}
            formatEmbeddedSubLabel={formatEmbeddedSubLabel}
            onClose={() => setOpenMenu('none')}
            onSeekBy={seekBy}
            onTogglePlay={togglePlay}
            onRateChange={handleRateChange}
            onAudioBoostChange={setAudioBoost}
            onAudioNightModeChange={setAudioNightMode}
            onAudioVoiceBoostChange={setAudioVoiceBoost}
            onSelectEmbeddedAudioTrack={handleSelectEmbeddedAudioTrack}
            onSelectNativeAudioTrack={handleSelectNativeAudioTrack}
            onSelectOffSubtitle={handleSelectOffSubtitle}
            onSelectAutoSubtitle={() => {
              if (!activeItem?.autoSubtitleVtt) return;
              disableAllNativeTextTracks();
              setSubtitleName(activeItem.autoSubtitleName ?? 'Subtitle');
              setSubtitleCues(parseWebVttCues(activeItem.autoSubtitleVtt));
              setSubtitleOffsetSec(0);
              setActiveSubKey('auto');
              setSubExtractError(null);
            }}
            onSelectEmbeddedSubtitle={(track) => {
              void handleSelectEmbeddedSubtitle(track);
            }}
            onSelectNativeTextTrack={handleSelectNativeTextTrack}
            onLoadSubtitle={() => void handleLoadSubtitle()}
            onToggleSubSearch={() => setSubSearchOpen((prev) => !prev)}
            onChangeSubSearchQuery={setSubSearchQuery}
            onChangeSubSearchLang={setSubSearchLang}
            onSearchOnlineSubtitles={() => {
              void handleSearchOnlineSubtitles();
            }}
            onSearchWebSubtitles={() => {
              void window.genetta.openSubtitleWebSearch(subSearchQuery, subSearchLang);
            }}
            onDownloadOnlineSubtitle={(item) => {
              void handleDownloadOnlineSubtitle(item);
            }}
            onSaveDownloadedSubtitle={() => {
              void handleSaveDownloadedSubtitle();
            }}
            onAdjustSubtitleOffset={(delta) =>
              setSubtitleOffsetSec((p) =>
                Math.max(-10, Math.min(10, Number((p + delta).toFixed(1)))),
              )
            }
            onResetSubtitleOffset={() => setSubtitleOffsetSec(0)}
            onChangeFilter={updateFilter}
            onSelectSleepTimer={(mins) => {
              void window.genetta.setSleepTimer(mins);
            }}
          />
        )}
      </div>
    </div>
  );
}
