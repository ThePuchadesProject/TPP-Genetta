import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  DEFAULT_IMAGE_FILTER,
  type ImageFilterProfile,
  type M3uChannel,
  type M3uStatePayload,
  type VpnStatus,
} from '../../shared/types.js';
import { GenettaHlsLoader } from '../media/genettaHlsLoader';
import {
  formatTime,
  getAudioContextCtor,
  sanitizeCueText,
} from '../media/playerUtils';
import LiveTvChannelDrawer from './LiveTvChannelDrawer';
import LiveTvMediaPanel from './LiveTvMediaPanel';

type LiveTvViewProps = {
  t: (key: string, params?: Record<string, string | number>) => string;
  gamepadConnected: boolean;
  isGamingMode: boolean;
  isFullscreen: boolean;
  isPip: boolean;
  isIncognito: boolean;
  vpnStatus: VpnStatus;
  sleepTimerEndsAt: number | null;
  onSetPip: (next: boolean) => void;
  onClose: () => void;
  onToggleFullscreen: () => void;
}

type QualityOption = {
  index: number;
  label: string;
  height: number;
  bitrate: number;
}

type TrackOption = {
  index: number;
  label: string;
}

function getMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'TV';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function normalizeSearch(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export default function LiveTvView({
  t,
  gamepadConnected,
  isGamingMode,
  isFullscreen,
  isPip,
  isIncognito,
  vpnStatus,
  sleepTimerEndsAt,
  onSetPip,
  onClose,
  onToggleFullscreen,
}: LiveTvViewProps) {
  const [m3uState, setM3uState] = useState<M3uStatePayload>({
    playlists: [],
    favoriteUrls: [],
  });
  const [loaded, setLoaded] = useState(false);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<M3uChannel | null>(null);
  const [openMenu, setOpenMenu] = useState<'none' | 'channels' | 'panel'>('channels');
  const [barHint, setBarHint] = useState<string | null>(null);
  const [managePlaylistsOpen, setManagePlaylistsOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'favorites'>('all');
  const [groupFilter, setGroupFilter] = useState<string>('__all__');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(200);

  const [addUrlOpen, setAddUrlOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [editingPlaylist, setEditingPlaylist] = useState(false);
  const [editNameInput, setEditNameInput] = useState('');
  const [editUrlInput, setEditUrlInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [streamError, setStreamError] = useState<string | null>(null);
  const [buffering, setBuffering] = useState(false);
  const [paused, setPaused] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isLiveStream, setIsLiveStream] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [qualities, setQualities] = useState<QualityOption[]>([]);
  const [selectedQuality, setSelectedQuality] = useState(-1);
  const [activeLevelInfo, setActiveLevelInfo] = useState<string | null>(null);
  const [audioTracks, setAudioTracks] = useState<TrackOption[]>([]);
  const [selectedAudioTrack, setSelectedAudioTrack] = useState(0);
  const [subtitleTracks, setSubtitleTracks] = useState<TrackOption[]>([]);
  const [selectedSubtitleTrack, setSelectedSubtitleTrack] = useState(-1);
  const [subtitleOffsetSec, setSubtitleOffsetSec] = useState(0);
  const [subtitleLines, setSubtitleLines] = useState<string[]>([]);

  const [imageFilter, setImageFilter] = useState<ImageFilterProfile>({
    ...DEFAULT_IMAGE_FILTER,
  });
  const [audioBoost, setAudioBoost] = useState(1);
  const [audioNightMode, setAudioNightMode] = useState(false);
  const [audioVoiceBoost, setAudioVoiceBoost] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [controlsVisible, setControlsVisible] = useState(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const panelPlayBtnRef = useRef<HTMLButtonElement | null>(null);
  const hideControlsTimerRef = useRef<number | null>(null);
  const osdHoveredRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioGainRef = useRef<GainNode | null>(null);
  const audioCompRef = useRef<DynamicsCompressorNode | null>(null);
  const audioVoiceRef = useRef<BiquadFilterNode | null>(null);
  const audioSrcReadyRef = useRef(false);
  const networkRetriesRef = useRef(0);
  const mediaRetriesRef = useRef(0);

  useEffect(() => {
    let mounted = true;
    void window.genetta.setM3uActive(true);
    Promise.all([window.genetta.getM3uState(), window.genetta.getM3uFilter()]).then(
      ([state, savedFilter]) => {
        if (!mounted) return;
        setM3uState(state);
        setImageFilter(savedFilter);
        if (state.playlists.length > 0) {
          setSelectedPlaylistId(state.playlists[0].id);
          setOpenMenu('channels');
        } else {
          setOpenMenu('none');
        }
        setLoaded(true);
      },
    );
    const offSleep = window.genetta.onSleepTimerFired(() => {
      videoRef.current?.pause();
      void window.genetta.setM3uPlaying(false);
    });
    return () => {
      mounted = false;
      offSleep();
      void window.genetta.setM3uPlaying(false);
      void window.genetta.setM3uActive(false);
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        audioGainRef.current = null;
        audioCompRef.current = null;
        audioVoiceRef.current = null;
        audioSrcReadyRef.current = false;
      }
    };
  }, []);

  useEffect(() => {
    if (isPip) {
      setOpenMenu('none');
    }
  }, [isPip]);

  useEffect(() => {
    if (!sleepTimerEndsAt) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [sleepTimerEndsAt]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (openMenu === 'channels' && drawerRef.current) {
        const activeBtn = drawerRef.current.querySelector<HTMLButtonElement>(
          '.livetv-channel-row.active .livetv-channel-btn',
        );
        const firstBtn = drawerRef.current.querySelector<HTMLButtonElement>(
          '.livetv-channel-btn, button:not(:disabled)',
        );
        (activeBtn ?? firstBtn)?.focus();
      } else if (openMenu === 'panel' && panelPlayBtnRef.current) {
        panelPlayBtnRef.current.focus();
      }
    }, 30);
    return () => window.clearTimeout(timer);
  }, [openMenu]);

  const activePlaylist = useMemo(() => {
    if (m3uState.playlists.length === 0) return null;
    return (
      m3uState.playlists.find((p) => p.id === selectedPlaylistId) ??
      m3uState.playlists[0]
    );
  }, [m3uState.playlists, selectedPlaylistId]);

  const favoriteSet = useMemo(
    () => new Set(m3uState.favoriteUrls),
    [m3uState.favoriteUrls],
  );

  const availableGroups = useMemo(() => {
    if (!activePlaylist) return [];
    const set = new Set<string>();
    for (const ch of activePlaylist.channels) {
      if (ch.group) set.add(ch.group);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activePlaylist]);

  const filteredChannels = useMemo(() => {
    if (!activePlaylist) return [];
    const q = normalizeSearch(searchQuery.trim());
    return activePlaylist.channels.filter((ch) => {
      if (filterMode === 'favorites' && !favoriteSet.has(ch.url)) return false;
      if (groupFilter !== '__all__' && ch.group !== groupFilter) return false;
      if (q) {
        const hay = normalizeSearch(`${ch.name} ${ch.group}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activePlaylist, filterMode, favoriteSet, groupFilter, searchQuery]);

  useEffect(() => {
    setVisibleLimit(200);
  }, [activePlaylist?.id, filterMode, groupFilter, searchQuery]);

  const visibleChannels = useMemo(
    () => filteredChannels.slice(0, visibleLimit),
    [filteredChannels, visibleLimit],
  );

  const stepChannel = useCallback(
    (delta: number) => {
      if (filteredChannels.length === 0) return;
      if (!selectedChannel) {
        setSelectedChannel(filteredChannels[0]);
        setOpenMenu('none');
        return;
      }
      const idx = filteredChannels.findIndex((c) => c.url === selectedChannel.url);
      if (idx === -1) {
        setSelectedChannel(filteredChannels[0]);
        return;
      }
      const next = (idx + delta + filteredChannels.length) % filteredChannels.length;
      setSelectedChannel(filteredChannels[next]);
    },
    [filteredChannels, selectedChannel],
  );

  const formatImportError = (code?: string): string => {
    if (code === 'empty') return t('m3u.errorEmpty');
    return t('m3u.errorImport');
  };

  const handleImportFile = async () => {
    setBusy(true);
    setStatusError(null);
    try {
      const res = await window.genetta.importM3uFile();
      if (res.canceled) return;
      if (res.ok && res.state) {
        setM3uState(res.state);
        if (res.playlist) {
          setSelectedPlaylistId(res.playlist.id);
          setGroupFilter('__all__');
          setFilterMode('all');
          if (res.playlist.channels.length === 1) {
            setSelectedChannel(res.playlist.channels[0]);
            setOpenMenu('none');
          } else {
            setOpenMenu('channels');
          }
        }
        return;
      }
      setStatusError(formatImportError(res.error));
    } finally {
      setBusy(false);
    }
  };

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setBusy(true);
    setStatusError(null);
    try {
      const res = await window.genetta.importM3uUrl(urlInput.trim(), nameInput.trim());
      if (res.ok && res.state) {
        setM3uState(res.state);
        setUrlInput('');
        setNameInput('');
        setAddUrlOpen(false);
        if (res.playlist) {
          setSelectedPlaylistId(res.playlist.id);
          setGroupFilter('__all__');
          setFilterMode('all');
          if (res.playlist.channels.length === 1) {
            setSelectedChannel(res.playlist.channels[0]);
            setOpenMenu('none');
          } else {
            setOpenMenu('channels');
          }
        }
        return;
      }
      setStatusError(formatImportError(res.error));
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshPlaylist = async () => {
    if (!activePlaylist || activePlaylist.sourceType !== 'url') return;
    setBusy(true);
    setStatusError(null);
    try {
      const res = await window.genetta.refreshM3uPlaylist(activePlaylist.id);
      if (res.ok && res.state) {
        setM3uState(res.state);
      } else {
        setStatusError(formatImportError(res.error));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRemovePlaylist = async () => {
    if (!activePlaylist) return;
    const res = await window.genetta.removeM3uPlaylist(activePlaylist.id);
    setM3uState(res.state);
    setEditingPlaylist(false);
    const nextPlaylist = res.state.playlists[0] ?? null;
    setSelectedPlaylistId(nextPlaylist?.id ?? null);
    setGroupFilter('__all__');
    if (
      selectedChannel &&
      !res.state.playlists.some((p) => p.channels.some((c) => c.url === selectedChannel.url))
    ) {
      setSelectedChannel(null);
    }
  };

  const handleSavePlaylistEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlaylist || !editNameInput.trim()) return;
    setBusy(true);
    setStatusError(null);
    try {
      const res = await window.genetta.updateM3uPlaylist(
        activePlaylist.id,
        editNameInput.trim(),
        activePlaylist.sourceType === 'url' ? editUrlInput.trim() : undefined,
      );
      if (res.ok && res.state) {
        setM3uState(res.state);
        setEditingPlaylist(false);
      } else {
        setStatusError(formatImportError(res.error));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleFavorite = async (channelUrl: string) => {
    const res = await window.genetta.toggleM3uFavorite(channelUrl);
    if (res.ok) {
      setM3uState(res.state);
    }
  };

  const updateImageFilter = (key: keyof ImageFilterProfile, value: number) => {
    const next: ImageFilterProfile = { ...imageFilter, [key]: value };
    setImageFilter(next);
    void window.genetta.setM3uFilter(next);
  };

  const resetImageFilters = () => {
    const next = { ...DEFAULT_IMAGE_FILTER };
    setImageFilter(next);
    void window.genetta.setM3uFilter(next);
  };

  useEffect(() => {
    const needsFx = audioBoost > 1.01 || audioNightMode || audioVoiceBoost;
    const video = videoRef.current;
    if (!audioSrcReadyRef.current) {
      if (!needsFx || !video) return;
      try {
        const AudioCtx = getAudioContextCtor();
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const src = ctx.createMediaElementSource(video);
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
        audioVoiceRef.current = voice;
        audioCompRef.current = comp;
        audioGainRef.current = gain;
        audioSrcReadyRef.current = true;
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
  }, [audioBoost, audioNightMode, audioVoiceBoost, selectedChannel]);

  const bumpControlsVisibility = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimerRef.current !== null) {
      window.clearTimeout(hideControlsTimerRef.current);
      hideControlsTimerRef.current = null;
    }
    if (selectedChannel && openMenu === 'none' && !paused && !osdHoveredRef.current) {
      hideControlsTimerRef.current = window.setTimeout(() => {
        if (!osdHoveredRef.current) {
          setControlsVisible(false);
        }
      }, 2800);
    }
  }, [selectedChannel, openMenu, paused]);

  useEffect(() => {
    bumpControlsVisibility();
    return () => {
      if (hideControlsTimerRef.current !== null) {
        window.clearTimeout(hideControlsTimerRef.current);
      }
    };
  }, [bumpControlsVisibility]);

  const syncSubtitleCues = useCallback(() => {
    const video = videoRef.current;
    if (!video || selectedSubtitleTrack < 0) {
      setSubtitleLines((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const syncTime = video.currentTime - subtitleOffsetSec;
    const collected: string[] = [];
    const seen = new Set<string>();
    const tracks = video.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      if (tr.mode === 'disabled') continue;
      const cues = tr.cues;
      if (!cues) continue;
      for (let j = 0; j < cues.length; j++) {
        const cue = cues[j] as VTTCue;
        if (
          typeof cue.startTime === 'number' &&
          typeof cue.endTime === 'number' &&
          cue.startTime <= syncTime &&
          syncTime <= cue.endTime &&
          typeof cue.text === 'string'
        ) {
          for (const line of sanitizeCueText(cue.text)) {
            if (!seen.has(line)) {
              seen.add(line);
              collected.push(line);
            }
          }
        }
      }
    }
    setSubtitleLines((prev) => {
      if (prev.length === collected.length && prev.every((l, idx) => l === collected[idx])) {
        return prev;
      }
      return collected;
    });
  }, [selectedSubtitleTrack, subtitleOffsetSec]);

  useEffect(() => {
    if (selectedSubtitleTrack < 0) {
      setSubtitleLines([]);
      return;
    }
    syncSubtitleCues();
    const id = window.setInterval(syncSubtitleCues, 150);
    return () => window.clearInterval(id);
  }, [selectedSubtitleTrack, syncSubtitleCues]);

  useEffect(() => {
    const video = videoRef.current;
    if (!selectedChannel || !video) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      setQualities([]);
      setAudioTracks([]);
      setSubtitleTracks([]);
      setSubtitleLines([]);
      setActiveLevelInfo(null);
      setStreamError(null);
      setBuffering(false);
      void window.genetta.setM3uPlaying(false);
      return;
    }

    setStreamError(null);
    setBuffering(true);
    setQualities([]);
    setSelectedQuality(-1);
    setAudioTracks([]);
    setSelectedAudioTrack(0);
    setSubtitleTracks([]);
    setSelectedSubtitleTrack(-1);
    setSubtitleLines([]);
    setActiveLevelInfo(null);
    networkRetriesRef.current = 0;
    mediaRetriesRef.current = 0;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (!Hls.isSupported()) {
      setBuffering(false);
      setStreamError(t('m3u.errorStream'));
      return;
    }

    const hls = new Hls({
      enableWorker: false,
      lowLatencyMode: false,
      liveSyncDurationCount: 3,
      backBufferLength: 30,
      // hls.js types expect its internal loader class signature; GenettaHlsLoader implements it at runtime.
      loader: GenettaHlsLoader as unknown as Hls['config']['loader'],
    });
    hls.subtitleDisplay = false;
    hlsRef.current = hls;

    const updateActiveLevel = () => {
      const idx = hls.currentLevel;
      const lvl = idx >= 0 ? hls.levels[idx] : null;
      if (!lvl) {
        setActiveLevelInfo(null);
        return;
      }
      const parts: string[] = [];
      if (lvl.height) parts.push(`${lvl.height}p`);
      if (lvl.bitrate) parts.push(`${(lvl.bitrate / 1_000_000).toFixed(1)} Mbps`);
      setActiveLevelInfo(parts.length > 0 ? parts.join(' · ') : null);
    };

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      const opts: QualityOption[] = hls.levels
        .map((lvl, index) => ({
          index,
          height: lvl.height || 0,
          bitrate: lvl.bitrate || 0,
          label: lvl.height
            ? `${lvl.height}p${lvl.bitrate ? ` (${(lvl.bitrate / 1_000_000).toFixed(1)}M)` : ''}`
            : lvl.bitrate
              ? `${Math.round(lvl.bitrate / 1000)} kbps`
              : `#${index + 1}`,
        }))
        .sort((a, b) => b.height - a.height || b.bitrate - a.bitrate);
      setQualities(opts);
      setSelectedQuality(hls.currentLevel);
      updateActiveLevel();
      video.play().catch(() => {});
    });

    hls.on(Hls.Events.LEVEL_SWITCHED, () => {
      updateActiveLevel();
    });

    hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
      setAudioTracks(
        hls.audioTracks.map((tr, index) => ({
          index,
          label: tr.name || tr.lang || `Audio ${index + 1}`,
        })),
      );
      setSelectedAudioTrack(hls.audioTrack);
    });

    hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
      setSubtitleTracks(
        hls.subtitleTracks.map((tr, index) => ({
          index,
          label: tr.name || tr.lang || `Sub ${index + 1}`,
        })),
      );
      hls.subtitleDisplay = false;
      setSelectedSubtitleTrack(hls.subtitleTrack);
    });

    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetriesRef.current < 2) {
        networkRetriesRef.current += 1;
        hls.startLoad();
        return;
      }
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRetriesRef.current < 2) {
        mediaRetriesRef.current += 1;
        hls.recoverMediaError();
        return;
      }
      setBuffering(false);
      setStreamError(t('m3u.errorStream'));
      void window.genetta.setM3uPlaying(false);
    });

    hls.attachMedia(video);
    hls.loadSource(selectedChannel.url);

    return () => {
      hls.destroy();
      if (hlsRef.current === hls) {
        hlsRef.current = null;
      }
      void window.genetta.setM3uPlaying(false);
    };
  }, [selectedChannel, reloadNonce, t]);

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
      btns[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };

    const onActivity = () => {
      bumpControlsVisibility();
    };

    const onGamepad = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      bumpControlsVisibility();
      if (action === 'back') {
        if (openMenu !== 'none') {
          setOpenMenu('none');
        } else if (isFullscreen) {
          onToggleFullscreen();
        } else if (isPip) {
          onSetPip(false);
        } else {
          onClose();
        }
      } else if (action === 'menu' || action === 'toggle-panel') {
        if (!isPip) {
          setOpenMenu((prev) => (prev === 'panel' ? 'none' : 'panel'));
        }
      } else if (action === 'prev-tab' || action === 'next-tab') {
        if (isPip) {
          stepBarButtons(action === 'next-tab' ? 1 : -1);
          return;
        }
        if (openMenu === 'channels') {
          if (action === 'next-tab') {
            setOpenMenu('panel');
          } else {
            setOpenMenu('none');
            window.setTimeout(() => stepBarButtons(-1), 30);
          }
        } else if (openMenu === 'panel') {
          if (action === 'prev-tab') {
            setOpenMenu('channels');
          } else {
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
  }, [openMenu, isFullscreen, isPip, onSetPip, onToggleFullscreen, onClose, bumpControlsVisibility]);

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
      bumpControlsVisibility();
      if (e.key === ' ') {
        const video = videoRef.current;
        if (!video || !selectedChannel) return;
        e.preventDefault();
        if (video.paused) video.play().catch(() => {});
        else video.pause();
      } else if (e.key === 'm' || e.key === 'M') {
        const video = videoRef.current;
        if (!video) return;
        e.preventDefault();
        video.muted = !video.muted;
      } else if (e.key === '[' || e.key === 'PageUp') {
        e.preventDefault();
        stepChannel(-1);
      } else if (e.key === ']' || e.key === 'PageDown') {
        e.preventDefault();
        stepChannel(1);
      } else if (e.key === 'r' || e.key === 'R') {
        if (!selectedChannel) return;
        e.preventDefault();
        setReloadNonce((n) => n + 1);
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setOpenMenu((prev) => (prev === 'channels' ? 'none' : 'channels'));
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setOpenMenu((prev) => (prev === 'panel' ? 'none' : 'panel'));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (openMenu !== 'none') {
          setOpenMenu('none');
        } else if (isFullscreen) {
          onToggleFullscreen();
        } else if (isPip) {
          onSetPip(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedChannel,
    stepChannel,
    openMenu,
    isFullscreen,
    isPip,
    onSetPip,
    onToggleFullscreen,
    onClose,
    bumpControlsVisibility,
  ]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video || !selectedChannel) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
  };

  const handleVolumeChange = (next: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = next;
    video.muted = next === 0;
    setVolume(next);
  };

  const handleQualityChange = (idx: number) => {
    const hls = hlsRef.current;
    if (!hls) return;
    hls.currentLevel = idx;
    setSelectedQuality(idx);
  };

  const handleAudioChange = (idx: number) => {
    const hls = hlsRef.current;
    if (!hls) return;
    hls.audioTrack = idx;
    setSelectedAudioTrack(idx);
  };

  const handleSubtitleChange = (idx: number) => {
    const hls = hlsRef.current;
    if (!hls) return;
    hls.subtitleTrack = idx;
    hls.subtitleDisplay = false;
    setSelectedSubtitleTrack(idx);
    if (idx < 0) setSubtitleLines([]);
  };

  const adjustSubtitleOffset = (delta: number) => {
    setSubtitleOffsetSec((prev) =>
      Math.max(-10, Math.min(10, Number((prev + delta).toFixed(1)))),
    );
  };

  const useSharp = imageFilter.sharpness > 0.005;
  const useGamma = Math.abs(imageFilter.gamma - 1) >= 0.005;
  const useWarmth = Math.abs(imageFilter.warmth) >= 0.005;
  const useBlackLift = imageFilter.blackLift > 0.005;
  const useSvg = useSharp || useGamma || useWarmth || useBlackLift;
  const liftVal = Number(Math.max(0, Math.min(0.35, imageFilter.blackLift)).toFixed(4));
  const liftSlope = Number((1 - liftVal).toFixed(4));
  const svgFilterId = `__genetta_m3u_fx_${Math.round(imageFilter.gamma * 100)}_${Math.round((imageFilter.warmth + 1) * 100)}_${Math.round(imageFilter.sharpness * 100)}_${Math.round(liftVal * 100)}`;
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

  if (!loaded) {
    return <div className="centered-screen">...</div>;
  }

  if (m3uState.playlists.length === 0) {
    return (
      <div className="centered-screen">
        <div className="livetv-empty">
          <div className="row-inline" style={{ justifyContent: 'space-between' }}>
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
            <div className="row-inline">
              {isIncognito && (
                <span className="incognito-badge">{t('incognito.label')}</span>
              )}
              {(vpnStatus === 'connected' || vpnStatus === 'killswitch-error') && (
                <span
                  className={`vpn-badge ${vpnStatus === 'killswitch-error' ? 'error' : ''}`}
                >
                  {vpnStatus === 'killswitch-error' ? 'VPN !' : 'VPN'}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h1 className="hero-title">{t('m3u.emptyTitle')}</h1>
            <p className="muted-text">{t('m3u.emptyBody')}</p>
          </div>

          <div className="row-inline">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => void handleImportFile()}
            >
              {t('m3u.importFile')}
            </button>
          </div>

          <form className="livetv-add-form" onSubmit={(e) => void handleImportUrl(e)}>
            <h2 className="section-title">{t('m3u.addUrlTitle')}</h2>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={t('m3u.playlistNamePlaceholder')}
              aria-label={t('m3u.playlistNamePlaceholder')}
            />
            <div className="row-inline">
              <input
                type="url"
                style={{ flex: '1 1 280px' }}
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder={t('m3u.playlistUrlPlaceholder')}
                aria-label={t('m3u.playlistUrlPlaceholder')}
              />
              <button
                type="submit"
                className="primary"
                disabled={busy || !urlInput.trim()}
              >
                {t('m3u.addAction')}
              </button>
            </div>
          </form>

          {statusError && <p className="field-error">{statusError}</p>}

          <p className="field-hint">{t('m3u.legalNotice')}</p>
        </div>
      </div>
    );
  }

  const showOsd = Boolean(selectedChannel && !isPip && (controlsVisible || paused));
  const hideCursor = Boolean(selectedChannel && openMenu === 'none' && !paused && !controlsVisible);
  const progressPct =
    !isLiveStream && duration > 0
      ? Math.max(0, Math.min(100, (currentTime / duration) * 100))
      : 0;

  return (
    <div
      className="livetv-shell"
      onMouseMove={bumpControlsVisibility}
      onClick={bumpControlsVisibility}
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
          <span className="pip-title" title={selectedChannel?.name}>
            {selectedChannel?.name ?? t('m3u.title')}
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
                {selectedChannel ? selectedChannel.name : activePlaylist?.name ?? t('m3u.title')}
              </span>
              {selectedChannel && (
                <span className="livetv-topbar-meta">
                  {isLiveStream
                    ? `● ${t('m3u.liveBadge')}`
                    : `${formatTime(currentTime)} / ${formatTime(duration)}`}
                  {activeLevelInfo ? ` · ${activeLevelInfo}` : ''}
                </span>
              )}
            </div>
          </div>

          <div className="livetv-topbar-right">
            {isIncognito && (
              <span className="incognito-badge">{t('incognito.label')}</span>
            )}
            {(vpnStatus === 'connected' || vpnStatus === 'killswitch-error') && (
              <span
                className={`vpn-badge ${vpnStatus === 'killswitch-error' ? 'error' : ''}`}
              >
                {vpnStatus === 'killswitch-error' ? 'VPN !' : 'VPN'}
              </span>
            )}
            <span
              className={`web-bar-active-hint ${barHint ? 'visible' : ''}`}
              aria-hidden="true"
            >
              {barHint ?? ''}
            </span>
            <button
              type="button"
              className={`web-bar-icon-btn ${openMenu === 'channels' ? 'option-active' : ''}`}
              data-bar-label={t('m3u.toggleSidebar')}
              aria-label={t('m3u.toggleSidebar')}
              onClick={() =>
                setOpenMenu((prev) => (prev === 'channels' ? 'none' : 'channels'))
              }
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
            {!isGamingMode && (
              <button
                type="button"
                className="web-bar-icon-btn"
                data-bar-label={t('web.pip')}
                aria-label={t('web.pip')}
                disabled={!selectedChannel}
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
        {openMenu === 'channels' && !isPip && (
          <LiveTvChannelDrawer
            t={t}
            drawerRef={drawerRef}
            gamepadConnected={gamepadConnected}
            m3uState={m3uState}
            activePlaylist={activePlaylist}
            managePlaylistsOpen={managePlaylistsOpen}
            editingPlaylist={editingPlaylist}
            addUrlOpen={addUrlOpen}
            busy={busy}
            nameInput={nameInput}
            urlInput={urlInput}
            editNameInput={editNameInput}
            editUrlInput={editUrlInput}
            statusError={statusError}
            searchQuery={searchQuery}
            filterMode={filterMode}
            groupFilter={groupFilter}
            availableGroups={availableGroups}
            filteredChannels={filteredChannels}
            visibleChannels={visibleChannels}
            visibleLimit={visibleLimit}
            selectedChannel={selectedChannel}
            favoriteSet={favoriteSet}
            getMonogram={getMonogram}
            onClose={() => setOpenMenu('none')}
            onToggleManagePlaylists={() => setManagePlaylistsOpen((v) => !v)}
            onSelectPlaylist={(playlistId) => {
              setSelectedPlaylistId(playlistId);
              setGroupFilter('__all__');
              setEditingPlaylist(false);
            }}
            onImportFile={() => void handleImportFile()}
            onToggleAddUrl={() => {
              setEditingPlaylist(false);
              setAddUrlOpen((v) => !v);
            }}
            onToggleEditPlaylist={() => {
              if (!editingPlaylist && activePlaylist) {
                setEditNameInput(activePlaylist.name);
                setEditUrlInput(activePlaylist.sourceUrl ?? '');
                setAddUrlOpen(false);
                setStatusError(null);
              }
              setEditingPlaylist((v) => !v);
            }}
            onRefreshPlaylist={() => void handleRefreshPlaylist()}
            onRemovePlaylist={() => void handleRemovePlaylist()}
            onChangeEditName={setEditNameInput}
            onChangeEditUrl={setEditUrlInput}
            onSavePlaylistEdit={(e) => void handleSavePlaylistEdit(e)}
            onCancelEditPlaylist={() => setEditingPlaylist(false)}
            onChangeNameInput={setNameInput}
            onChangeUrlInput={setUrlInput}
            onImportUrl={(e) => void handleImportUrl(e)}
            onChangeSearchQuery={setSearchQuery}
            onChangeFilterMode={setFilterMode}
            onChangeGroupFilter={setGroupFilter}
            onSelectChannel={(ch) => {
              setSelectedChannel(ch);
              setOpenMenu('none');
            }}
            onToggleFavorite={(url) => void handleToggleFavorite(url)}
            onLoadMore={() => setVisibleLimit((n) => n + 200)}
          />
        )}

        <main className={`livetv-stage ${hideCursor ? 'cursor-hidden' : ''}`}>
          <video
            ref={videoRef}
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
            onClick={() => {
              if (openMenu !== 'none') {
                setOpenMenu('none');
              } else {
                togglePlay();
              }
            }}
            onDoubleClick={onToggleFullscreen}
            onPlay={() => {
              setPaused(false);
              void window.genetta.setM3uPlaying(true);
            }}
            onPause={() => {
              setPaused(true);
              void window.genetta.setM3uPlaying(false);
            }}
            onEnded={() => {
              setPaused(true);
              void window.genetta.setM3uPlaying(false);
            }}
            onWaiting={() => setBuffering(true)}
            onPlaying={() => {
              setBuffering(false);
              setStreamError(null);
            }}
            onCanPlay={() => setBuffering(false)}
            onVolumeChange={(e) => {
              setMuted(e.currentTarget.muted);
              setVolume(e.currentTarget.volume);
            }}
            onTimeUpdate={(e) => {
              const d = e.currentTarget.duration;
              setIsLiveStream(!Number.isFinite(d) || d <= 0);
              setCurrentTime(e.currentTarget.currentTime || 0);
              setDuration(Number.isFinite(d) && d > 0 ? d : 0);
              syncSubtitleCues();
            }}
          />

          {subtitleLines.length > 0 && (
            <div
              className={`livetv-subtitles ${showOsd ? 'above-osd' : ''}`}
              aria-live="off"
            >
              {subtitleLines.map((line, i) => (
                <span key={`${i}-${line}`} className="livetv-subtitle-line">
                  {line}
                </span>
              ))}
            </div>
          )}

          {!selectedChannel && openMenu === 'none' && (
            <div className="livetv-overlay-msg">
              <p className="muted-text">{t('m3u.selectChannelPrompt')}</p>
              <button
                type="button"
                className="primary"
                onClick={() => setOpenMenu('channels')}
              >
                {t('m3u.toggleSidebar')}
              </button>
            </div>
          )}

          {selectedChannel && buffering && !streamError && (
            <div className="livetv-status">{t('m3u.buffering')}</div>
          )}

          {selectedChannel && streamError && (
            <div className="livetv-overlay-msg">
              <p className="field-error">{streamError}</p>
              <button
                type="button"
                className="primary"
                onClick={() => setReloadNonce((n) => n + 1)}
              >
                {t('m3u.retry')}
              </button>
            </div>
          )}

          {selectedChannel && !isPip && (
            <div
              className={`livetv-ytbar ${showOsd ? '' : 'hidden'}`}
              onMouseEnter={() => {
                osdHoveredRef.current = true;
                bumpControlsVisibility();
              }}
              onMouseLeave={() => {
                osdHoveredRef.current = false;
                bumpControlsVisibility();
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {!isLiveStream && duration > 0 && (
                <div
                  className="livetv-yt-seek"
                  role="slider"
                  aria-label="Seek"
                  aria-valuemin={0}
                  aria-valuemax={Math.floor(duration)}
                  aria-valuenow={Math.floor(currentTime)}
                  tabIndex={0}
                  onClick={(e) => {
                    const video = videoRef.current;
                    if (!video || !duration) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    video.currentTime = pct * duration;
                  }}
                  onKeyDown={(e) => {
                    const video = videoRef.current;
                    if (!video || !duration) return;
                    if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      e.stopPropagation();
                      video.currentTime = Math.max(0, video.currentTime - 10);
                    } else if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      e.stopPropagation();
                      video.currentTime = Math.min(duration, video.currentTime + 10);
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
                    onClick={() => stepChannel(-1)}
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
                    onClick={() => stepChannel(1)}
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
                    {isLiveStream
                      ? `● ${t('m3u.liveBadge')}`
                      : `${formatTime(currentTime)} / ${formatTime(duration)}`}
                  </span>
                </div>

                <div className="livetv-yt-group">
                  <button
                    type="button"
                    className={`livetv-yt-btn ${openMenu === 'channels' ? 'active' : ''}`}
                    title={t('m3u.toggleSidebar')}
                    aria-label={t('m3u.toggleSidebar')}
                    onClick={() =>
                      setOpenMenu((prev) => (prev === 'channels' ? 'none' : 'channels'))
                    }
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
                    onClick={() =>
                      setOpenMenu((prev) => (prev === 'panel' ? 'none' : 'panel'))
                    }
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
                  {!isGamingMode && (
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
          <LiveTvMediaPanel
            t={t}
            gamepadConnected={gamepadConnected}
            panelPlayBtnRef={panelPlayBtnRef}
            selectedChannel={selectedChannel}
            paused={paused}
            muted={muted}
            volume={volume}
            audioBoost={audioBoost}
            audioNightMode={audioNightMode}
            audioVoiceBoost={audioVoiceBoost}
            qualities={qualities}
            selectedQuality={selectedQuality}
            audioTracks={audioTracks}
            selectedAudioTrack={selectedAudioTrack}
            subtitleTracks={subtitleTracks}
            selectedSubtitleTrack={selectedSubtitleTrack}
            subtitleOffsetSec={subtitleOffsetSec}
            imageFilter={imageFilter}
            sleepTimerEndsAt={sleepTimerEndsAt}
            nowMs={nowMs}
            onClose={() => setOpenMenu('none')}
            onPrevChannel={() => stepChannel(-1)}
            onTogglePlay={togglePlay}
            onNextChannel={() => stepChannel(1)}
            onReload={() => setReloadNonce((n) => n + 1)}
            onToggleFullscreen={onToggleFullscreen}
            onToggleMute={toggleMute}
            onVolumeChange={handleVolumeChange}
            onAudioBoostChange={setAudioBoost}
            onAudioNightModeChange={setAudioNightMode}
            onAudioVoiceBoostChange={setAudioVoiceBoost}
            onQualityChange={handleQualityChange}
            onAudioTrackChange={handleAudioChange}
            onSubtitleTrackChange={handleSubtitleChange}
            onAdjustSubtitleOffset={adjustSubtitleOffset}
            onResetSubtitleOffset={() => setSubtitleOffsetSec(0)}
            onChangeImageFilter={(next) => {
              setImageFilter(next);
              void window.genetta.setM3uFilter(next);
            }}
            onResetImageFilters={resetImageFilters}
            onSelectSleepTimer={(mins) => {
              void window.genetta.setSleepTimer(mins);
            }}
          />
        )}
      </div>
    </div>
  );
}
