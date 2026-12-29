import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import type { M3uChannel, M3uStatePayload, VpnStatus } from '../../shared/types.js';
import { GenettaHlsLoader } from '../media/genettaHlsLoader';

interface LiveTvViewProps {
  t: (key: string, params?: Record<string, string | number>) => string;
  isFullscreen: boolean;
  isIncognito: boolean;
  vpnStatus: VpnStatus;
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

export function LiveTvView({
  t,
  isFullscreen,
  isIncognito,
  vpnStatus,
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
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [filterMode, setFilterMode] = useState<'all' | 'favorites'>('all');
  const [groupFilter, setGroupFilter] = useState<string>('__all__');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(200);

  const [addUrlOpen, setAddUrlOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [nameInput, setNameInput] = useState('');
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

  const [controlsVisible, setControlsVisible] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideControlsTimerRef = useRef<number | null>(null);
  const networkRetriesRef = useRef(0);
  const mediaRetriesRef = useRef(0);

  useEffect(() => {
    let mounted = true;
    window.genetta.getM3uState().then((state) => {
      if (!mounted) return;
      setM3uState(state);
      if (state.playlists.length > 0) {
        setSelectedPlaylistId(state.playlists[0].id);
      }
      setLoaded(true);
    });
    return () => {
      mounted = false;
      void window.genetta.setM3uPlaying(false);
    };
  }, []);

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

  const handleToggleFavorite = async (channelUrl: string) => {
    const res = await window.genetta.toggleM3uFavorite(channelUrl);
    if (res.ok) {
      setM3uState(res.state);
    }
  };

  const bumpControlsVisibility = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimerRef.current !== null) {
      window.clearTimeout(hideControlsTimerRef.current);
      hideControlsTimerRef.current = null;
    }
    if (isFullscreen && !paused) {
      hideControlsTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3500);
    }
  }, [isFullscreen, paused]);

  useEffect(() => {
    bumpControlsVisibility();
    return () => {
      if (hideControlsTimerRef.current !== null) {
        window.clearTimeout(hideControlsTimerRef.current);
      }
    };
  }, [bumpControlsVisibility]);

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
      lowLatencyMode: true,
      backBufferLength: 30,
      loader: GenettaHlsLoader as unknown as Hls['config']['loader'],
    });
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
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
        return;
      }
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
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (isFullscreen) {
          onToggleFullscreen();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedChannel, stepChannel, isFullscreen, onToggleFullscreen, onClose]);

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
    setSelectedSubtitleTrack(idx);
  };

  if (!loaded) {
    return <div className="centered-screen">...</div>;
  }

  if (m3uState.playlists.length === 0) {
    return (
      <div className="centered-screen">
        <div className="livetv-empty">
          <div className="row-inline" style={{ justifyContent: 'space-between' }}>
            <button type="button" onClick={onClose}>
              {t('web.home')}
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

  return (
    <div
      className="livetv-shell"
      onMouseMove={bumpControlsVisibility}
      onClick={bumpControlsVisibility}
    >
      {!isFullscreen && (
        <header className="web-bar livetv-topbar">
          <button type="button" className="web-nav-btn" onClick={onClose}>
            {t('web.home')}
          </button>

          <select
            className="livetv-select"
            aria-label={t('m3u.title')}
            value={activePlaylist?.id ?? ''}
            onChange={(e) => {
              setSelectedPlaylistId(e.target.value);
              setGroupFilter('__all__');
            }}
          >
            {m3uState.playlists.map((pl) => (
              <option key={pl.id} value={pl.id}>
                {pl.name} ({pl.channels.length})
              </option>
            ))}
          </select>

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
            onClick={() => setAddUrlOpen((v) => !v)}
          >
            + {t('m3u.importUrl')}
          </button>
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

          <input
            type="search"
            className="livetv-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('m3u.searchPlaceholder')}
            aria-label={t('m3u.searchPlaceholder')}
          />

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
            className={`web-nav-btn ${sidebarOpen ? 'option-active' : ''}`}
            onClick={() => setSidebarOpen((v) => !v)}
          >
            {t('m3u.toggleSidebar')}
          </button>

          <button type="button" className="web-nav-btn" onClick={onToggleFullscreen}>
            {t('web.fullscreen')}
          </button>
        </header>
      )}

      {!isFullscreen && addUrlOpen && (
        <form className="livetv-inline-add" onSubmit={(e) => void handleImportUrl(e)}>
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={t('m3u.playlistNamePlaceholder')}
            aria-label={t('m3u.playlistNamePlaceholder')}
          />
          <input
            type="url"
            style={{ flex: '1 1 280px' }}
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder={t('m3u.playlistUrlPlaceholder')}
            aria-label={t('m3u.playlistUrlPlaceholder')}
          />
          <button type="submit" className="primary" disabled={busy || !urlInput.trim()}>
            {t('m3u.addAction')}
          </button>
          {statusError && <span className="field-error">{statusError}</span>}
        </form>
      )}

      {!isFullscreen && !addUrlOpen && statusError && (
        <div className="livetv-inline-error">
          <span className="field-error">{statusError}</span>
        </div>
      )}

      <div className="livetv-body">
        {!isFullscreen && sidebarOpen && (
          <aside className="livetv-sidebar">
            <div className="livetv-filters">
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
                        onClick={() => setSelectedChannel(ch)}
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

            <p className="field-hint livetv-sidebar-legal">{t('m3u.legalNotice')}</p>
          </aside>
        )}

        <main className="livetv-stage">
          <video
            ref={videoRef}
            className="livetv-video"
            playsInline
            onClick={togglePlay}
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
            }}
          />

          {!selectedChannel && (
            <div className="livetv-overlay-msg">
              <p className="muted-text">{t('m3u.selectChannelPrompt')}</p>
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

          {selectedChannel && (controlsVisible || !isFullscreen) && (
            <div className="livetv-controls">
              <div className="livetv-now-info">
                <span className="livetv-now-title">{selectedChannel.name}</span>
                <span className="livetv-now-meta">
                  {selectedChannel.group ? `${selectedChannel.group} · ` : ''}
                  {isLiveStream
                    ? `● ${t('m3u.liveBadge')}`
                    : `${formatTime(currentTime)} / ${formatTime(duration)}`}
                  {activeLevelInfo ? ` · ${activeLevelInfo}` : ''}
                </span>
              </div>

              <div className="livetv-controls-bar">
                <button
                  type="button"
                  className="web-nav-btn"
                  title={t('m3u.prevChannel')}
                  aria-label={t('m3u.prevChannel')}
                  onClick={() => stepChannel(-1)}
                >
                  ⏮
                </button>
                <button type="button" className="web-nav-btn" onClick={togglePlay}>
                  {paused ? t('media.play') : t('media.pause')}
                </button>
                <button
                  type="button"
                  className="web-nav-btn"
                  title={t('m3u.nextChannel')}
                  aria-label={t('m3u.nextChannel')}
                  onClick={() => stepChannel(1)}
                >
                  ⏭
                </button>

                <button type="button" className="web-nav-btn" onClick={toggleMute}>
                  {muted ? t('audio.unmute') : t('audio.mute')}
                </button>
                <input
                  type="range"
                  className="livetv-volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  aria-label={t('audio.mute')}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                />

                {qualities.length > 0 && (
                  <select
                    className="livetv-select"
                    value={selectedQuality}
                    aria-label={t('m3u.qualityAuto')}
                    onChange={(e) => handleQualityChange(Number(e.target.value))}
                  >
                    <option value={-1}>{t('m3u.qualityAuto')}</option>
                    {qualities.map((q) => (
                      <option key={q.index} value={q.index}>
                        {q.label}
                      </option>
                    ))}
                  </select>
                )}

                {audioTracks.length > 1 && (
                  <select
                    className="livetv-select"
                    value={selectedAudioTrack}
                    aria-label={t('m3u.audioTrack')}
                    onChange={(e) => handleAudioChange(Number(e.target.value))}
                  >
                    {audioTracks.map((tr) => (
                      <option key={tr.index} value={tr.index}>
                        {tr.label}
                      </option>
                    ))}
                  </select>
                )}

                {subtitleTracks.length > 0 && (
                  <select
                    className="livetv-select"
                    value={selectedSubtitleTrack}
                    aria-label={t('m3u.subtitles')}
                    onChange={(e) => handleSubtitleChange(Number(e.target.value))}
                  >
                    <option value={-1}>{t('m3u.subtitlesOff')}</option>
                    {subtitleTracks.map((tr) => (
                      <option key={tr.index} value={tr.index}>
                        {tr.label}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  className="icon-btn"
                  title={t('common.reload')}
                  aria-label={t('common.reload')}
                  onClick={() => setReloadNonce((n) => n + 1)}
                >
                  ↻
                </button>
                <button
                  type="button"
                  className="web-nav-btn"
                  onClick={onToggleFullscreen}
                >
                  {t('web.fullscreen')}
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
