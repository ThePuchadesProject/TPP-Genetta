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

interface LiveTvViewProps {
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

interface QualityOption {
  index: number;
  label: string;
  height: number;
  bitrate: number;
}

interface TrackOption {
  index: number;
  label: string;
}

const TIMER_OPTIONS: Array<number | null> = [null, 15, 30, 60];

function getMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'TV';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function normalizeSearch(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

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

function formatRemaining(endsAt: number, now: number): string {
  const sec = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function sanitizeCueText(raw: string): string[] {
  const cleaned = raw
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
  return cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function LiveTvView({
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
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [controlsVisible, setControlsVisible] = useState(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const panelPlayBtnRef = useRef<HTMLButtonElement | null>(null);
  const hideControlsTimerRef = useRef<number | null>(null);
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

  const bumpControlsVisibility = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimerRef.current !== null) {
      window.clearTimeout(hideControlsTimerRef.current);
      hideControlsTimerRef.current = null;
    }
    if (selectedChannel && openMenu === 'none' && !paused) {
      hideControlsTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3500);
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
          ? '.livetv-osd button:not(:disabled)'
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
    if (imageFilter.sharpness > 0.005) {
      parts.push('url(#__genetta_m3u_sharpen)');
    }
    return parts.length > 0 ? parts.join(' ') : undefined;
  }, [imageFilter]);

  if (!loaded) {
    return <div className="centered-screen">...</div>;
  }

  if (m3uState.playlists.length === 0) {
    return (
      <div className="centered-screen">
        <div className="livetv-empty">
          <div className="row-inline" style={{ justifyContent: 'space-between' }}>
            <button type="button" className="livetv-back-btn" onClick={onClose}>
              ← {t('m3u.backHome')}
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

  const showOsd = Boolean(selectedChannel && openMenu === 'none' && controlsVisible && !isPip);

  return (
    <div
      className="livetv-shell"
      onMouseMove={bumpControlsVisibility}
      onClick={bumpControlsVisibility}
    >
      {useSharp && (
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
            <filter id="__genetta_m3u_sharpen">
              <feConvolveMatrix
                order="3"
                edgeMode="duplicate"
                preserveAlpha="true"
                kernelMatrix={sharpMatrix}
              />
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
        <header className="web-bar livetv-topbar">
          <div className="livetv-topbar-left">
            <button type="button" className="livetv-back-btn" onClick={onClose}>
              ← {t('m3u.backHome')}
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
            <button
              type="button"
              className={`web-nav-btn ${openMenu === 'channels' ? 'option-active' : ''}`}
              onClick={() =>
                setOpenMenu((prev) => (prev === 'channels' ? 'none' : 'channels'))
              }
            >
              {t('m3u.toggleSidebar')}
            </button>
            <button
              type="button"
              className={`web-nav-btn ${openMenu === 'panel' ? 'option-active' : ''}`}
              onClick={() => setOpenMenu((prev) => (prev === 'panel' ? 'none' : 'panel'))}
            >
              {t('media.panelTitle')}
            </button>
            {!isGamingMode && (
              <button
                type="button"
                className="web-nav-btn"
                disabled={!selectedChannel}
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

      <main className="livetv-stage">
        <video
          ref={videoRef}
          className="livetv-video"
          style={videoFilterCss ? { filter: videoFilterCss } : undefined}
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

        {showOsd && (
          <div className="livetv-osd">
            <button
              type="button"
              className="icon-btn"
              title={t('m3u.prevChannel')}
              aria-label={t('m3u.prevChannel')}
              onClick={() => stepChannel(-1)}
            >
              ⏮
            </button>
            <button type="button" className="primary" onClick={togglePlay}>
              {paused ? t('media.play') : t('media.pause')}
            </button>
            <button
              type="button"
              className="icon-btn"
              title={t('m3u.nextChannel')}
              aria-label={t('m3u.nextChannel')}
              onClick={() => stepChannel(1)}
            >
              ⏭
            </button>
            <button
              type="button"
              className="icon-btn"
              title={muted ? t('audio.unmute') : t('audio.mute')}
              aria-label={muted ? t('audio.unmute') : t('audio.mute')}
              onClick={toggleMute}
            >
              {muted ? '🔇' : '🔊'}
            </button>
            {isFullscreen && (
              <>
                <button
                  type="button"
                  className="web-nav-btn"
                  onClick={() => setOpenMenu('channels')}
                >
                  {t('m3u.toggleSidebar')}
                </button>
                <button
                  type="button"
                  className="web-nav-btn"
                  onClick={() => setOpenMenu('panel')}
                >
                  {t('media.panelTitle')}
                </button>
                <button
                  type="button"
                  className="web-nav-btn"
                  onClick={onToggleFullscreen}
                >
                  {t('web.fullscreen')}
                </button>
              </>
            )}
          </div>
        )}

        {openMenu === 'channels' && (
          <div
            className="livetv-menu-backdrop start"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpenMenu('none');
            }}
          >
            <aside
              ref={drawerRef}
              className="livetv-drawer"
              aria-label={t('m3u.toggleSidebar')}
            >
              <div className="livetv-menu-header">
                <strong>{t('m3u.toggleSidebar')}</strong>
                <div className="row-inline">
                  {gamepadConnected && (
                    <span
                      className="gamepad-hint-pill"
                      title={t('controls.l1r1SwitchHint')}
                    >
                      L1 / R1
                    </span>
                  )}
                  <button
                    type="button"
                    className={`web-nav-btn ${managePlaylistsOpen ? 'option-active' : ''}`}
                    onClick={() => setManagePlaylistsOpen((v) => !v)}
                  >
                    {t('m3u.managePlaylists', { count: m3uState.playlists.length })}
                  </button>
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

              {managePlaylistsOpen && (
                <section className="livetv-manage-box">
                  <select
                    className="livetv-select"
                    aria-label={t('m3u.title')}
                    value={activePlaylist?.id ?? ''}
                    onChange={(e) => {
                      setSelectedPlaylistId(e.target.value);
                      setGroupFilter('__all__');
                      setEditingPlaylist(false);
                    }}
                  >
                    {m3uState.playlists.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.name} ({pl.channels.length})
                      </option>
                    ))}
                  </select>

                  <div className="row-inline">
                    <button
                      type="button"
                      className="web-nav-btn"
                      disabled={busy}
                      onClick={() => void handleImportFile()}
                    >
                      + {t('m3u.importFile')}
                    </button>
                    <button
                      type="button"
                      className={`web-nav-btn ${addUrlOpen ? 'option-active' : ''}`}
                      onClick={() => {
                        setEditingPlaylist(false);
                        setAddUrlOpen((v) => !v);
                      }}
                    >
                      + {t('m3u.importUrl')}
                    </button>
                    {activePlaylist && (
                      <button
                        type="button"
                        className={`icon-btn ${editingPlaylist ? 'option-active' : ''}`}
                        disabled={busy}
                        title={t('m3u.editPlaylist')}
                        aria-label={t('m3u.editPlaylist')}
                        onClick={() => {
                          if (!editingPlaylist) {
                            setEditNameInput(activePlaylist.name);
                            setEditUrlInput(activePlaylist.sourceUrl ?? '');
                            setAddUrlOpen(false);
                            setStatusError(null);
                          }
                          setEditingPlaylist((v) => !v);
                        }}
                      >
                        ✎
                      </button>
                    )}
                    {activePlaylist?.sourceType === 'url' && (
                      <button
                        type="button"
                        className="icon-btn"
                        disabled={busy}
                        title={t('m3u.refresh')}
                        aria-label={t('m3u.refresh')}
                        onClick={() => void handleRefreshPlaylist()}
                      >
                        ↻
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={busy}
                      title={t('m3u.removePlaylist')}
                      aria-label={t('m3u.removePlaylist')}
                      onClick={() => void handleRemovePlaylist()}
                    >
                      ✕
                    </button>
                  </div>

                  {editingPlaylist && activePlaylist && (
                    <form
                      className="livetv-drawer-add-form"
                      onSubmit={(e) => void handleSavePlaylistEdit(e)}
                    >
                      <input
                        type="text"
                        value={editNameInput}
                        onChange={(e) => setEditNameInput(e.target.value)}
                        placeholder={t('m3u.playlistNamePlaceholder')}
                        aria-label={t('m3u.playlistNamePlaceholder')}
                      />
                      {activePlaylist.sourceType === 'url' && (
                        <input
                          type="url"
                          value={editUrlInput}
                          onChange={(e) => setEditUrlInput(e.target.value)}
                          placeholder={t('m3u.playlistUrlPlaceholder')}
                          aria-label={t('m3u.playlistUrlPlaceholder')}
                        />
                      )}
                      <div className="row-inline">
                        <button
                          type="submit"
                          className="primary"
                          disabled={
                            busy ||
                            !editNameInput.trim() ||
                            (activePlaylist.sourceType === 'url' && !editUrlInput.trim())
                          }
                        >
                          {t('common.save')}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setEditingPlaylist(false)}
                        >
                          {t('common.cancel')}
                        </button>
                      </div>
                    </form>
                  )}

                  {addUrlOpen && (
                    <form
                      className="livetv-drawer-add-form"
                      onSubmit={(e) => void handleImportUrl(e)}
                    >
                      <input
                        type="text"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder={t('m3u.playlistNamePlaceholder')}
                        aria-label={t('m3u.playlistNamePlaceholder')}
                      />
                      <input
                        type="url"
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
                    </form>
                  )}

                  {statusError && <span className="field-error">{statusError}</span>}
                  <p className="field-hint" style={{ fontSize: '0.76rem', margin: 0 }}>
                    {t('m3u.legalNotice')}
                  </p>
                </section>
              )}

              <div className="livetv-filters">
                <input
                  type="search"
                  className="livetv-search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('m3u.searchPlaceholder')}
                  aria-label={t('m3u.searchPlaceholder')}
                />
                <div className="row-inline">
                  <button
                    type="button"
                    className={filterMode === 'all' ? 'option-active' : ''}
                    onClick={() => setFilterMode('all')}
                  >
                    {t('m3u.filterAll')}
                  </button>
                  <button
                    type="button"
                    className={filterMode === 'favorites' ? 'option-active' : ''}
                    onClick={() => setFilterMode('favorites')}
                  >
                    ★ {t('m3u.filterFavorites')}
                  </button>
                </div>
                {availableGroups.length > 0 && (
                  <select
                    className="livetv-select"
                    value={groupFilter}
                    aria-label={t('m3u.allGroups')}
                    onChange={(e) => setGroupFilter(e.target.value)}
                  >
                    <option value="__all__">{t('m3u.allGroups')}</option>
                    {availableGroups.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                )}
                <span className="field-hint">
                  {t('m3u.channelCount', { count: filteredChannels.length })}
                </span>
              </div>

              <div className="livetv-channel-list">
                {visibleChannels.length === 0 ? (
                  <p className="field-hint" style={{ padding: '12px' }}>
                    {t('m3u.noChannels')}
                  </p>
                ) : (
                  visibleChannels.map((ch) => {
                    const isActive = selectedChannel?.url === ch.url;
                    const isFav = favoriteSet.has(ch.url);
                    return (
                      <div
                        key={ch.id}
                        className={`livetv-channel-row ${isActive ? 'active' : ''}`}
                      >
                        <button
                          type="button"
                          className="livetv-channel-btn"
                          title={ch.name}
                          onClick={() => {
                            setSelectedChannel(ch);
                            setOpenMenu('none');
                          }}
                        >
                          <span className="livetv-monogram" aria-hidden="true">
                            {getMonogram(ch.name)}
                          </span>
                          <span className="livetv-channel-text">
                            <span className="livetv-channel-name">{ch.name}</span>
                            {ch.group && (
                              <span className="livetv-channel-group">{ch.group}</span>
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          className={`icon-btn livetv-fav-btn ${isFav ? 'active' : ''}`}
                          title={t('m3u.favoriteToggle')}
                          aria-label={t('m3u.favoriteToggle')}
                          onClick={() => void handleToggleFavorite(ch.url)}
                        >
                          {isFav ? '★' : '☆'}
                        </button>
                      </div>
                    );
                  })
                )}
                {filteredChannels.length > visibleLimit && (
                  <button
                    type="button"
                    style={{ margin: '8px 12px' }}
                    onClick={() => setVisibleLimit((n) => n + 200)}
                  >
                    {t('m3u.loadMore', {
                      count: filteredChannels.length - visibleLimit,
                    })}
                  </button>
                )}
              </div>
            </aside>
          </div>
        )}

        {openMenu === 'panel' && (
          <div
            className="livetv-menu-backdrop end"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpenMenu('none');
            }}
          >
            <aside className="livetv-panel" aria-label={t('media.panelTitle')}>
              <div className="media-panel-header">
                <strong>{t('media.panelTitle')}</strong>
                <div className="row-inline">
                  {gamepadConnected && (
                    <span
                      className="gamepad-hint-pill"
                      title={t('controls.l1r1SwitchHint')}
                    >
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

              <section className="media-section">
                <span className="section-title">{t('media.controls')}</span>
                <div className="option-row">
                  <button
                    type="button"
                    title={t('m3u.prevChannel')}
                    aria-label={t('m3u.prevChannel')}
                    onClick={() => stepChannel(-1)}
                  >
                    ⏮
                  </button>
                  <button
                    ref={panelPlayBtnRef}
                    type="button"
                    className="primary"
                    disabled={!selectedChannel}
                    onClick={togglePlay}
                  >
                    {paused ? t('media.play') : t('media.pause')}
                  </button>
                  <button
                    type="button"
                    title={t('m3u.nextChannel')}
                    aria-label={t('m3u.nextChannel')}
                    onClick={() => stepChannel(1)}
                  >
                    ⏭
                  </button>
                </div>

                <div className="row-inline">
                  <button
                    type="button"
                    className="web-nav-btn"
                    disabled={!selectedChannel}
                    onClick={() => setReloadNonce((n) => n + 1)}
                  >
                    ↻ {t('common.reload')}
                  </button>
                  <button
                    type="button"
                    className="web-nav-btn"
                    onClick={onToggleFullscreen}
                  >
                    {t('web.fullscreen')}
                  </button>
                </div>

                <div className="slider-field">
                  <div className="slider-label">
                    <span>{t('media.volume')}</span>
                    <button
                      type="button"
                      className="tab-item-main"
                      onClick={toggleMute}
                    >
                      {muted ? t('media.muted') : `${Math.round(volume * 100)}%`}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  />
                </div>
              </section>

              <section className="media-section">
                <span className="section-title">{t('m3u.tracksSection')}</span>

                <label className="slider-field">
                  <span className="field-hint">{t('m3u.quality')}</span>
                  <select
                    className="livetv-select"
                    value={selectedQuality}
                    disabled={qualities.length === 0}
                    onChange={(e) => handleQualityChange(Number(e.target.value))}
                  >
                    <option value={-1}>{t('m3u.qualityAuto')}</option>
                    {qualities.map((q) => (
                      <option key={q.index} value={q.index}>
                        {q.label}
                      </option>
                    ))}
                  </select>
                </label>

                {audioTracks.length > 1 && (
                  <label className="slider-field">
                    <span className="field-hint">{t('m3u.audioTrack')}</span>
                    <select
                      className="livetv-select"
                      value={selectedAudioTrack}
                      onChange={(e) => handleAudioChange(Number(e.target.value))}
                    >
                      {audioTracks.map((tr) => (
                        <option key={tr.index} value={tr.index}>
                          {tr.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {subtitleTracks.length > 0 && (
                  <label className="slider-field">
                    <span className="field-hint">{t('m3u.subtitles')}</span>
                    <select
                      className="livetv-select"
                      value={selectedSubtitleTrack}
                      onChange={(e) => handleSubtitleChange(Number(e.target.value))}
                    >
                      <option value={-1}>{t('m3u.subtitlesOff')}</option>
                      {subtitleTracks.map((tr) => (
                        <option key={tr.index} value={tr.index}>
                          {tr.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {selectedSubtitleTrack >= 0 && (
                  <div className="slider-field">
                    <span className="field-hint">{t('m3u.subtitleSync')}</span>
                    <div className="subtitle-sync-row">
                      <button
                        type="button"
                        onClick={() => adjustSubtitleOffset(-0.5)}
                      >
                        -0.5s
                      </button>
                      <button
                        type="button"
                        className={`subtitle-sync-value ${Math.abs(subtitleOffsetSec) > 0.01 ? 'active' : ''}`}
                        title={t('media.reset')}
                        onClick={() => setSubtitleOffsetSec(0)}
                      >
                        {subtitleOffsetSec > 0 ? '+' : ''}
                        {subtitleOffsetSec.toFixed(1)}s
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustSubtitleOffset(0.5)}
                      >
                        +0.5s
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <section className="media-section">
                <div className="slider-label">
                  <span className="section-title">{t('media.filters')}</span>
                  <button
                    type="button"
                    className="tab-item-main"
                    onClick={resetImageFilters}
                  >
                    {t('media.reset')}
                  </button>
                </div>

                <div className="slider-field">
                  <div className="slider-label">
                    <span>{t('media.brightness')}</span>
                    <span className="field-hint">
                      {Math.round(imageFilter.brightness * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.5}
                    step={0.02}
                    value={imageFilter.brightness}
                    onChange={(e) =>
                      updateImageFilter('brightness', Number(e.target.value))
                    }
                  />
                </div>

                <div className="slider-field">
                  <div className="slider-label">
                    <span>{t('media.contrast')}</span>
                    <span className="field-hint">
                      {Math.round(imageFilter.contrast * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.5}
                    step={0.02}
                    value={imageFilter.contrast}
                    onChange={(e) =>
                      updateImageFilter('contrast', Number(e.target.value))
                    }
                  />
                </div>

                <div className="slider-field">
                  <div className="slider-label">
                    <span>{t('media.saturate')}</span>
                    <span className="field-hint">
                      {Math.round(imageFilter.saturate * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={0.05}
                    value={imageFilter.saturate}
                    onChange={(e) =>
                      updateImageFilter('saturate', Number(e.target.value))
                    }
                  />
                </div>

                <div className="slider-field">
                  <div className="slider-label">
                    <span>{t('media.sharpness')}</span>
                    <span className="field-hint">
                      {Math.round(imageFilter.sharpness * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={imageFilter.sharpness}
                    onChange={(e) =>
                      updateImageFilter('sharpness', Number(e.target.value))
                    }
                  />
                </div>
              </section>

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
                  {TIMER_OPTIONS.map((mins) => {
                    const active =
                      mins === null
                        ? sleepTimerEndsAt === null
                        : sleepTimerEndsAt !== null;
                    return (
                      <button
                        key={mins ?? 'off'}
                        type="button"
                        className={active && mins === null ? 'option-active' : ''}
                        onClick={() => {
                          void window.genetta.setSleepTimer(mins);
                        }}
                      >
                        {mins === null ? t('media.timerOff') : `${mins}m`}
                      </button>
                    );
                  })}
                </div>
              </section>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
