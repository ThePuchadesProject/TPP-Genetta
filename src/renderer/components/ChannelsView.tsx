import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { rankVideosForYou } from '../../shared/channelRanker.js';
import {
  DEFAULT_CHANNEL_GROUP_IDS,
  type QrCompanionSessionInfo,
  type YtChannelsStatePayload,
  type YtFeedVideo,
} from '../../shared/types.js';
import ChannelAddModal from './ChannelAddModal';
import ChannelGroupsModal from './ChannelGroupsModal';
import ChannelQrModal from './ChannelQrModal';
import ChannelsManageTab from './ChannelsManageTab';
import ChannelVideoCard, {
  getChannelAvatarColor,
  getChannelMonogram,
} from './ChannelVideoCard';

type ChannelsTab = 'forYou' | 'latest' | 'watchLater' | 'history' | 'manage';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type ChannelsViewProps = {
  t: TranslateFn;
  onPlayVideo: (video: YtFeedVideo) => void;
  onOpenYoutubeSearch: (query: string) => void;
  onOpenYoutubeUrl: (url: string) => void;
  onClose: () => void;
};

const TABS_ORDER: readonly ChannelsTab[] = [
  'forYou',
  'latest',
  'watchLater',
  'history',
  'manage',
];

const EMPTY_CHANNELS_STATE: YtChannelsStatePayload = {
  channels: [],
  groups: [],
  videos: [],
  watchLater: [],
  history: [],
  searchHistory: [],
  hideShorts: false,
  lastRefreshedAt: null,
};

export default function ChannelsView({
  t,
  onPlayVideo,
  onOpenYoutubeSearch,
  onOpenYoutubeUrl,
  onClose,
}: ChannelsViewProps) {
  const [state, setState] = useState<YtChannelsStatePayload>(EMPTY_CHANNELS_STATE);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<ChannelsTab>('forYou');
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedChannelId, setSelectedChannelId] = useState('');
  const [unwatchedOnly, setUnwatchedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addInput, setAddInput] = useState('');
  const [addGroupIds, setAddGroupIds] = useState<string[]>([]);
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState('');

  const [groupsModalOpen, setGroupsModalOpen] = useState(false);

  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrBusy, setQrBusy] = useState(false);
  const [qrInfo, setQrInfo] = useState<QrCompanionSessionInfo | null>(null);
  const [qrError, setQrError] = useState('');

  const defaultGroupsForQr = useMemo(
    () =>
      DEFAULT_CHANNEL_GROUP_IDS.map((id) => ({
        id,
        label: t(`channels.group.${id}`),
      })),
    [t],
  );

  // Load saved profile channels and auto-refresh if the cache is older than 20 minutes.
  useEffect(() => {
    let mounted = true;
    window.genetta
      .getChannelsState()
      .then((loaded) => {
        if (!mounted) return;
        setState(loaded);
        setLoading(false);
        const stale =
          !loaded.lastRefreshedAt ||
          Date.now() - loaded.lastRefreshedAt > 20 * 60_000;
        if (loaded.channels.length > 0 && stale) {
          setRefreshing(true);
          void window.genetta
            .refreshYtChannels()
            .then((res) => {
              if (mounted && res.ok) setState(res.state);
            })
            .finally(() => {
              if (mounted) setRefreshing(false);
            });
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const unsubState = window.genetta.onChannelsStateChanged((next) => {
      if (!mounted) return;
      setState(next);
    });

    return () => {
      mounted = false;
      unsubState();
      void window.genetta.stopChannelsQr();
    };
  }, []);

  // Keyboard Escape and gamepad L1/R1/Back navigation.
  useEffect(() => {
    const closeQr = () => {
      setQrModalOpen(false);
      setQrInfo(null);
      setQrError('');
      void window.genetta.stopChannelsQr();
    };

    const handleBackAction = () => {
      if (qrModalOpen) {
        closeQr();
        return;
      }
      if (groupsModalOpen) {
        setGroupsModalOpen(false);
        return;
      }
      if (addModalOpen) {
        setAddModalOpen(false);
        return;
      }
      if (selectedChannelId) {
        setSelectedChannelId('');
        return;
      }
      onClose();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleBackAction();
      }
    };

    const onGamepad = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      if (action === 'back') {
        handleBackAction();
        return;
      }
      if (
        !addModalOpen &&
        !groupsModalOpen &&
        !qrModalOpen &&
        (action === 'prev-tab' || action === 'next-tab')
      ) {
        setActiveTab((current) => {
          const index = TABS_ORDER.indexOf(current);
          const delta = action === 'next-tab' ? 1 : -1;
          return TABS_ORDER[(index + delta + TABS_ORDER.length) % TABS_ORDER.length];
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('genetta:channels-gamepad', onGamepad);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('genetta:channels-gamepad', onGamepad);
    };
  }, [addModalOpen, groupsModalOpen, qrModalOpen, selectedChannelId, onClose]);

  const channelById = useMemo(() => {
    const map = new Map<string, (typeof state.channels)[number]>();
    for (const ch of state.channels) {
      map.set(ch.channelId, ch);
    }
    return map;
  }, [state.channels]);

  const groupNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of state.groups) {
      map.set(g.id, g.name);
    }
    return map;
  }, [state.groups]);

  const followedIds = useMemo(
    () => new Set(state.channels.map((c) => c.channelId)),
    [state.channels],
  );

  const watchLaterIds = useMemo(
    () => new Set(state.watchLater.map((v) => v.videoId)),
    [state.watchLater],
  );

  const watchedIds = useMemo(
    () => new Set(state.history.map((h) => h.videoId)),
    [state.history],
  );

  const uniqueWatchedByChannel = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of state.history) {
      counts.set(entry.channelId, (counts.get(entry.channelId) ?? 0) + 1);
    }
    return counts;
  }, [state.history]);

  const historyAvatarByChannel = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of state.history) {
      if (entry.channelAvatarUrl && !map.has(entry.channelId)) {
        map.set(entry.channelId, entry.channelAvatarUrl);
      }
    }
    return map;
  }, [state.history]);

  const selectedChannel = selectedChannelId
    ? channelById.get(selectedChannelId) ?? null
    : null;

  const rankedForYou = useMemo(() => rankVideosForYou(state), [state]);

  // "Similar to what you watch": unseen videos from the user's most-watched groups.
  const similarVideos = useMemo(() => {
    if (state.history.length === 0 && state.watchLater.length === 0) return [];
    const activeGroupIds = new Set<string>();
    for (const h of state.history.slice(0, 12)) {
      const ch = channelById.get(h.channelId);
      if (!ch) continue;
      for (const gid of ch.groupIds) activeGroupIds.add(gid);
    }
    for (const wl of state.watchLater.slice(0, 8)) {
      const ch = channelById.get(wl.channelId);
      if (!ch) continue;
      for (const gid of ch.groupIds) activeGroupIds.add(gid);
    }
    return rankedForYou
      .filter((v) => {
        if (watchedIds.has(v.videoId)) return false;
        const ch = channelById.get(v.channelId);
        if (!ch) return false;
        return ch.groupIds.some((gid) => activeGroupIds.has(gid));
      })
      .slice(0, 4);
  }, [rankedForYou, state.history, state.watchLater, channelById, watchedIds]);

  const showSimilarSection =
    activeTab === 'forYou' &&
    !searchQuery.trim() &&
    !selectedGroupId &&
    !selectedChannelId &&
    similarVideos.length > 0;

  const similarVideoIds = useMemo(
    () => new Set(similarVideos.map((v) => v.videoId)),
    [similarVideos],
  );

  const filteredVideos = useMemo(() => {
    let base: YtFeedVideo[];
    if (activeTab === 'forYou') {
      base = rankedForYou;
    } else if (activeTab === 'latest') {
      base = [...state.videos].sort((a, b) => b.publishedAt - a.publishedAt);
    } else if (activeTab === 'watchLater') {
      base = state.watchLater;
    } else if (activeTab === 'history') {
      base = state.history.map((h) => ({
        videoId: h.videoId,
        channelId: h.channelId,
        channelTitle: h.channelTitle,
        title: h.title,
        publishedAt: h.watchedAt,
        thumbnailUrl: h.thumbnailUrl,
        watchUrl: h.watchUrl,
      }));
    } else {
      base = [];
    }

    const q = searchQuery.trim().toLowerCase();
    return base.filter((video) => {
      if (selectedChannelId && (activeTab === 'forYou' || activeTab === 'latest')) {
        if (video.channelId !== selectedChannelId) return false;
      }
      if (
        (activeTab === 'forYou' || activeTab === 'latest') &&
        selectedGroupId &&
        !selectedChannelId
      ) {
        const ch = channelById.get(video.channelId);
        if (!ch || !ch.groupIds.includes(selectedGroupId)) return false;
      }
      if (
        unwatchedOnly &&
        (activeTab === 'forYou' || activeTab === 'latest') &&
        watchedIds.has(video.videoId)
      ) {
        return false;
      }
      if (q) {
        const matchesTitle = video.title.toLowerCase().includes(q);
        const matchesChannel = video.channelTitle.toLowerCase().includes(q);
        if (!matchesTitle && !matchesChannel) return false;
      }
      return true;
    });
  }, [
    activeTab,
    rankedForYou,
    state,
    selectedGroupId,
    selectedChannelId,
    unwatchedOnly,
    watchedIds,
    searchQuery,
    channelById,
  ]);

  const mainGridVideos = useMemo(() => {
    if (!showSimilarSection) return filteredVideos;
    return filteredVideos.filter((video) => !similarVideoIds.has(video.videoId));
  }, [filteredVideos, showSimilarSection, similarVideoIds]);

  const showNotice = (message: string, isError = false) => {
    if (isError) {
      setErrorMessage(message);
      setStatusMessage('');
    } else {
      setStatusMessage(message);
      setErrorMessage('');
    }
    window.setTimeout(() => {
      setStatusMessage((current) => (current === message ? '' : current));
      setErrorMessage((current) => (current === message ? '' : current));
    }, 4000);
  };

  const handleSelectChannel = (channelId: string) => {
    if (selectedChannelId === channelId) {
      setSelectedChannelId('');
      return;
    }
    setSelectedChannelId(channelId);
    setSelectedGroupId('');
    if (activeTab !== 'latest' && activeTab !== 'forYou') {
      setActiveTab('latest');
    }
  };

  const triggerYoutubeSearch = (query: string) => {
    const trimmed = query.trim();
    if (trimmed) {
      void window.genetta.recordYtSearch(trimmed).then((res) => {
        if (res.ok) setState(res.state);
      });
    }
    onOpenYoutubeSearch(trimmed);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    triggerYoutubeSearch(searchQuery);
  };

  const handleRefresh = async () => {
    if (refreshing || state.channels.length === 0) return;
    setRefreshing(true);
    try {
      const res = await window.genetta.refreshYtChannels();
      if (res.ok) {
        setState(res.state);
        showNotice(t('channels.refreshed'));
      }
    } catch {
      showNotice(t('channels.errorNetwork'), true);
    } finally {
      setRefreshing(false);
    }
  };

  const handleToggleHideShorts = async () => {
    const res = await window.genetta.setYtHideShorts(!state.hideShorts);
    if (!res.ok) return;
    setState(res.state);
    if (res.state.channels.length === 0) return;

    setRefreshing(true);
    try {
      const refreshed = await window.genetta.refreshYtChannels();
      if (refreshed.ok) setState(refreshed.state);
    } finally {
      setRefreshing(false);
    }
  };

  const handleImport = async () => {
    setRefreshing(true);
    try {
      const res = await window.genetta.importYtSubscriptions();
      if (res.canceled) return;
      if (!res.ok) {
        setAddError(t('channels.errorImport'));
        showNotice(t('channels.errorImport'), true);
        return;
      }
      if (res.state) setState(res.state);
      setAddModalOpen(false);
      setAddError('');
      showNotice(t('channels.importedCount', { n: res.importedCount ?? 0 }));
      setActiveTab('forYou');
    } finally {
      setRefreshing(false);
    }
  };

  const handleOpenQr = async () => {
    setAddModalOpen(false);
    setQrModalOpen(true);
    setQrBusy(true);
    setQrError('');
    try {
      const qrGroups =
        state.groups.length > 0
          ? state.groups.map((g) => ({ id: g.id, label: g.name }))
          : defaultGroupsForQr;
      const res = await window.genetta.startChannelsQr({
        title: t('channels.qrTitle'),
        subtitle: t('channels.qrSubtitle'),
        tabChannel: t('channels.addChannel'),
        tabVideo: t('channels.saveWatchLater'),
        tabImport: t('channels.importCsv'),
        channelPlaceholder: 'https://www.youtube.com/@handle',
        groupLabel: t('channels.groupLabel'),
        addBtn: t('channels.addChannel'),
        videoPlaceholder: 'https://youtu.be/...',
        watchLaterBtn: t('channels.tabWatchLater'),
        playNowBtn: t('channels.playNow'),
        importHint: t('channels.takeoutHint'),
        importBtn: t('channels.importCsv'),
        groups: qrGroups,
      });
      if (!res.ok || !res.info) {
        setQrError(
          res.error === 'no-lan-ip'
            ? t('channels.qrNoNetwork')
            : t('channels.errorNetwork'),
        );
        return;
      }
      setQrInfo(res.info);
    } finally {
      setQrBusy(false);
    }
  };

  const handleCloseQr = () => {
    setQrModalOpen(false);
    setQrInfo(null);
    setQrError('');
    void window.genetta.stopChannelsQr();
  };

  const handleAddChannelDirect = async (
    targetInput: string,
    groupName: string,
    groupIds?: string[],
  ) => {
    if (!targetInput.trim() || addBusy) return false;
    setAddBusy(true);
    setAddError('');
    try {
      const res = await window.genetta.addYtChannel(
        targetInput.trim(),
        groupName.trim(),
        groupIds,
      );
      if (!res.ok) {
        if (res.error === 'limit-reached') setAddError(t('channels.errorLimit'));
        else if (
          res.error === 'channel-not-found' ||
          res.error === 'invalid-channel-url'
        ) {
          setAddError(t('channels.errorInvalidChannel'));
        } else {
          setAddError(t('channels.errorNetwork'));
        }
        return false;
      }
      if (res.state) setState(res.state);
      showNotice(
        res.alreadyFollowed
          ? t('channels.alreadyFollowed')
          : t('channels.channelAdded'),
      );
      return true;
    } finally {
      setAddBusy(false);
    }
  };

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await handleAddChannelDirect(addInput, '', addGroupIds);
    if (ok) {
      setAddModalOpen(false);
      setAddInput('');
      setAddGroupIds([]);
    }
  };

  const handleSaveVideoUrl = async () => {
    if (!addInput.trim() || addBusy) return;
    setAddBusy(true);
    setAddError('');
    try {
      const res = await window.genetta.addYtVideoWatchLater(addInput.trim());
      if (!res.ok) {
        setAddError(t('channels.errorInvalidChannel'));
        return;
      }
      if (res.state) setState(res.state);
      setAddModalOpen(false);
      setAddInput('');
      setActiveTab('watchLater');
      showNotice(t('channels.savedWatchLater'));
    } finally {
      setAddBusy(false);
    }
  };

  const handleWatchVideo = async (video: YtFeedVideo) => {
    try {
      const res = await window.genetta.recordYtWatch(video);
      if (res.ok) setState(res.state);
    } catch {
      // Still play the video even if recording local history fails.
    }
    onPlayVideo(video);
  };

  const handleToggleWatchLater = async (video: YtFeedVideo) => {
    const wasSaved = watchLaterIds.has(video.videoId);
    const res = await window.genetta.toggleYtWatchLater(video);
    if (res.ok) {
      setState(res.state);
      showNotice(
        wasSaved ? t('channels.removedWatchLater') : t('channels.savedWatchLater'),
      );
    }
  };

  const handleRemoveHistoryItem = async (videoId: string) => {
    const res = await window.genetta.removeYtHistoryItem(videoId);
    if (res.ok) setState(res.state);
  };

  const handleRemoveChannel = async (channelId: string) => {
    const res = await window.genetta.removeYtChannel(channelId);
    if (res.ok) {
      setState(res.state);
      if (selectedChannelId === channelId) setSelectedChannelId('');
    }
  };

  const handleClearHistory = async () => {
    const res = await window.genetta.clearYtHistory();
    if (res.ok) setState(res.state);
  };

  const openAddModal = () => {
    setAddError('');
    setAddGroupIds([]);
    setAddModalOpen(true);
  };

  const renderChannelAvatar = (channelId: string, title: string, avatarUrl?: string) => {
    const showImg = Boolean(avatarUrl && !failedAvatars[channelId]);
    if (showImg) {
      return (
        <img
          src={avatarUrl}
          alt=""
          onError={() =>
            setFailedAvatars((prev) => ({
              ...prev,
              [channelId]: true,
            }))
          }
        />
      );
    }
    return getChannelMonogram(title);
  };

  const renderCard = (video: YtFeedVideo) => {
    const isHistoryTab = activeTab === 'history';
    const ch = channelById.get(video.channelId);
    const isFollowed = followedIds.has(video.channelId);
    return (
      <ChannelVideoCard
        key={video.videoId}
        video={video}
        t={t}
        channelAvatarUrl={ch?.avatarUrl ?? historyAvatarByChannel.get(video.channelId)}
        isWatched={!isHistoryTab && watchedIds.has(video.videoId)}
        isSaved={watchLaterIds.has(video.videoId)}
        showWatchLater={!isHistoryTab}
        isChannelFollowed={isFollowed}
        onFollowChannel={
          !isFollowed
            ? (channelId) => void handleAddChannelDirect(channelId, '')
            : undefined
        }
        onWatch={(selected) => void handleWatchVideo(selected)}
        onToggleWatchLater={(selected) => void handleToggleWatchLater(selected)}
        onSelectChannel={
          isFollowed
            ? handleSelectChannel
            : (channelId) => onOpenYoutubeUrl(`https://www.youtube.com/channel/${channelId}`)
        }
        onRemoveFromHistory={
          isHistoryTab
            ? (videoId) => void handleRemoveHistoryItem(videoId)
            : undefined
        }
      />
    );
  };

  const showCategoryBar =
    (activeTab === 'forYou' || activeTab === 'latest') && state.channels.length > 0;
  const showAvatarStrip =
    (activeTab === 'latest' || Boolean(selectedChannelId)) &&
    state.channels.length > 0 &&
    activeTab !== 'manage';
  const trimmedSearch = searchQuery.trim();

  return (
    <main className="channels-view">
      <div className="channels-shell">
        <header className="channels-topbar">
          <div className="channels-topbar-left">
            <button type="button" className="channels-back-btn" onClick={onClose}>
              <span aria-hidden="true">←</span>
              <span>{t('web.home')}</span>
            </button>
            <h1 className="channels-title">{t('channels.title')}</h1>
          </div>

          <form className="channels-search-bar" onSubmit={handleSearchSubmit}>
            <input
              type="search"
              className="channels-search-input"
              placeholder={t('channels.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button
              type="submit"
              className="channels-search-submit"
              title={t('channels.searchOnYoutube')}
              aria-label={t('channels.searchOnYoutube')}
            >
              <svg
                viewBox="0 0 24 24"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
          </form>

          <div className="channels-topbar-actions">
            <button
              type="button"
              className="icon-btn channels-refresh-btn"
              title={t('channels.qrButton')}
              aria-label={t('channels.qrButton')}
              onClick={() => void handleOpenQr()}
            >
              <svg
                viewBox="0 0 24 24"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <path d="M14 14h3v3h-3zM20 14v3M14 20h6" />
              </svg>
            </button>
            <button
              type="button"
              className="icon-btn channels-refresh-btn"
              title={refreshing ? t('channels.refreshing') : t('channels.refresh')}
              aria-label={refreshing ? t('channels.refreshing') : t('channels.refresh')}
              disabled={refreshing || state.channels.length === 0}
              onClick={() => void handleRefresh()}
            >
              <svg
                className={refreshing ? 'channels-spin' : undefined}
                viewBox="0 0 24 24"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <polyline points="21 3 21 9 15 9" />
              </svg>
            </button>
            <button
              type="button"
              className="primary channels-add-btn"
              onClick={openAddModal}
            >
              <span>+</span>
              <span>{t('channels.addChannel')}</span>
            </button>
          </div>
        </header>

        <div className="channels-nav-row">
          <nav className="channels-tabs" aria-label={t('channels.title')}>
            {TABS_ORDER.map((tab) => (
              <button
                key={tab}
                type="button"
                className={`channels-tab-btn ${activeTab === tab ? 'active' : ''}`}
                onClick={() => setActiveTab(tab)}
              >
                {tab === 'forYou' && t('channels.tabForYou')}
                {tab === 'latest' && t('channels.tabLatest')}
                {tab === 'watchLater' && (
                  <>
                    <span>{t('channels.tabWatchLater')}</span>
                    {state.watchLater.length > 0 && (
                      <span className="channels-tab-count">
                        {state.watchLater.length}
                      </span>
                    )}
                  </>
                )}
                {tab === 'history' && t('channels.tabHistory')}
                {tab === 'manage' && (
                  <>
                    <span>{t('channels.tabManage')}</span>
                    {state.channels.length > 0 && (
                      <span className="channels-tab-count">
                        {state.channels.length}
                      </span>
                    )}
                  </>
                )}
              </button>
            ))}
          </nav>

          <div className="channels-nav-actions">
            <button
              type="button"
              className="secondary channels-chip-btn"
              onClick={() => setGroupsModalOpen(true)}
            >
              {t('channels.manageGroups')} ({state.groups.length})
            </button>
            {activeTab === 'history' && state.history.length > 0 && (
              <button
                type="button"
                className="secondary channels-chip-btn"
                onClick={() => void handleClearHistory()}
              >
                {t('channels.clearHistory')}
              </button>
            )}
          </div>
        </div>

        {state.searchHistory.length > 0 && activeTab !== 'manage' && (
          <div className="channels-search-history">
            <span className="field-hint">{t('channels.recentSearches')}:</span>
            <div className="channels-groups">
              {state.searchHistory.slice(0, 8).map((query) => (
                <span key={query} className="channels-search-chip">
                  <button
                    type="button"
                    className="channels-search-chip-label"
                    onClick={() => triggerYoutubeSearch(query)}
                  >
                    {query}
                  </button>
                  <button
                    type="button"
                    className="channels-search-chip-remove"
                    aria-label={t('common.delete')}
                    onClick={() => {
                      void window.genetta.removeYtSearchItem(query).then((res) => {
                        if (res.ok) setState(res.state);
                      });
                    }}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
            <button
              type="button"
              className="tab-item-main"
              onClick={() => {
                void window.genetta.clearYtSearchHistory().then((res) => {
                  if (res.ok) setState(res.state);
                });
              }}
            >
              {t('channels.clearSearches')}
            </button>
          </div>
        )}

        {(statusMessage || errorMessage) && (
          <div
            className={`channels-notice ${errorMessage ? 'error' : ''}`}
            role="status"
          >
            {errorMessage || statusMessage}
          </div>
        )}

        {trimmedSearch && activeTab !== 'manage' && (
          <button
            type="button"
            className="channels-yt-search-row"
            onClick={() => triggerYoutubeSearch(trimmedSearch)}
          >
            <span>{t('channels.searchYoutubeFor', { q: trimmedSearch })}</span>
            <span aria-hidden="true">→</span>
          </button>
        )}

        {loading ? (
          <div className="channels-empty">
            <p className="field-hint">{t('common.loading')}</p>
          </div>
        ) : state.channels.length === 0 &&
          activeTab !== 'watchLater' &&
          activeTab !== 'history' ? (
          <section className="channels-empty">
            <div className="channels-empty-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="30"
                height="30"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" />
                <path d="M8 2h8" />
                <polygon
                  points="10 9.5 15 12 10 14.5 10 9.5"
                  fill="currentColor"
                  stroke="none"
                />
              </svg>
            </div>
            <h2>{t('channels.emptyTitle')}</h2>
            <p className="channels-empty-desc">{t('channels.emptyBody')}</p>
            <span className="channels-privacy-pill">{t('channels.localBadge')}</span>
            <div className="channels-empty-actions">
              <button type="button" className="primary" onClick={openAddModal}>
                <span>+</span>
                <span>{t('channels.addChannel')}</span>
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => void handleOpenQr()}
              >
                {t('channels.qrButton')}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => triggerYoutubeSearch('')}
              >
                {t('channels.searchOnYoutube')}
              </button>
            </div>
            <p className="field-hint channels-takeout-hint">
              {t('channels.takeoutHint')}
            </p>
          </section>
        ) : activeTab === 'manage' ? (
          <ChannelsManageTab
            t={t}
            channels={state.channels}
            groups={state.groups}
            uniqueWatchedByChannel={uniqueWatchedByChannel}
            refreshing={refreshing}
            onOpenQr={() => void handleOpenQr()}
            onOpenGroups={() => setGroupsModalOpen(true)}
            onImport={() => void handleImport()}
            onViewChannel={(channelId) => {
              setSelectedChannelId(channelId);
              setSelectedGroupId('');
              setActiveTab('latest');
            }}
            onRemoveChannel={(channelId) => void handleRemoveChannel(channelId)}
          />
        ) : (
          <section className="channels-content">
            {showAvatarStrip && (
              <div className="channels-avatar-strip" role="list">
                <button
                  type="button"
                  className={`channels-avatar-chip ${selectedChannelId === '' ? 'active' : ''}`}
                  onClick={() => setSelectedChannelId('')}
                >
                  <span className="channels-avatar-circle all" aria-hidden="true">
                    ★
                  </span>
                  <span className="channels-avatar-label">
                    {t('channels.groupAll')}
                  </span>
                </button>
                {state.channels.map((ch) => (
                  <button
                    key={ch.channelId}
                    type="button"
                    className={`channels-avatar-chip ${selectedChannelId === ch.channelId ? 'active' : ''}`}
                    title={ch.title}
                    onClick={() => handleSelectChannel(ch.channelId)}
                  >
                    <span
                      className="channels-avatar-circle"
                      style={{ backgroundColor: getChannelAvatarColor(ch.channelId) }}
                      aria-hidden="true"
                    >
                      {renderChannelAvatar(ch.channelId, ch.title, ch.avatarUrl)}
                    </span>
                    <span className="channels-avatar-label">{ch.title}</span>
                  </button>
                ))}
              </div>
            )}

            {showCategoryBar && (
              <div className="channels-toolbar">
                <div className="channels-groups">
                  <button
                    type="button"
                    className={`channels-group-pill ${selectedGroupId === '' && !selectedChannelId ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedGroupId('');
                      setSelectedChannelId('');
                    }}
                  >
                    {t('channels.groupAll')}
                  </button>
                  {state.groups.map((g) => {
                    const isActive = !selectedChannelId && selectedGroupId === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        className={`channels-group-pill ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          setSelectedChannelId('');
                          setSelectedGroupId(g.id);
                        }}
                      >
                        {g.name}
                      </button>
                    );
                  })}
                </div>
                <div className="channels-toolbar-right">
                  <button
                    type="button"
                    className={`channels-group-pill ${unwatchedOnly ? 'active' : ''}`}
                    onClick={() => setUnwatchedOnly((prev) => !prev)}
                  >
                    {t('channels.unwatchedOnly')}
                  </button>
                  <button
                    type="button"
                    className={`channels-group-pill ${state.hideShorts ? 'active' : ''}`}
                    onClick={() => void handleToggleHideShorts()}
                  >
                    {t('channels.hideShorts')}
                  </button>
                </div>
              </div>
            )}

            {selectedChannel && (activeTab === 'forYou' || activeTab === 'latest') && (
              <div className="channels-selected-banner">
                <div className="channels-selected-info">
                  <span
                    className="channels-monogram"
                    style={{
                      backgroundColor: getChannelAvatarColor(selectedChannel.channelId),
                    }}
                    aria-hidden="true"
                  >
                    {renderChannelAvatar(
                      selectedChannel.channelId,
                      selectedChannel.title,
                      selectedChannel.avatarUrl,
                    )}
                  </span>
                  <div className="channels-selected-text">
                    <strong>{selectedChannel.title}</strong>
                    <span className="field-hint">
                      {selectedChannel.groupIds
                        .map((id) => groupNameById.get(id))
                        .filter(Boolean)
                        .join(', ')}
                      {selectedChannel.groupIds.length > 0 ? ' · ' : ''}
                      {t('channels.rssLimitNote')}
                    </span>
                  </div>
                </div>
                <div className="channels-manage-actions">
                  <button
                    type="button"
                    className="secondary channels-chip-btn"
                    onClick={() =>
                      onOpenYoutubeUrl(
                        `https://www.youtube.com/channel/${selectedChannel.channelId}/videos`,
                      )
                    }
                  >
                    {t('channels.openChannelOnYoutube')} →
                  </button>
                  <button
                    type="button"
                    className="icon-btn channels-refresh-btn"
                    aria-label={t('common.close')}
                    onClick={() => setSelectedChannelId('')}
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {showSimilarSection && (
              <div className="channels-section-block">
                <h2 className="channels-section-heading">
                  {t('channels.similarHeading')}
                </h2>
                <div className="channels-grid">
                  {similarVideos.map((video) => renderCard(video))}
                </div>
              </div>
            )}

            {mainGridVideos.length === 0 ? (
              <div className="channels-empty compact">
                <p className="field-hint">
                  {activeTab === 'watchLater'
                    ? t('channels.watchLaterEmpty')
                    : activeTab === 'history'
                      ? t('channels.historyEmpty')
                      : t('channels.noVideos')}
                </p>
                {trimmedSearch && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => triggerYoutubeSearch(trimmedSearch)}
                  >
                    {t('channels.searchYoutubeFor', { q: trimmedSearch })}
                  </button>
                )}
              </div>
            ) : (
              <div className="channels-grid">
                {mainGridVideos.map((video) => renderCard(video))}
              </div>
            )}
          </section>
        )}
      </div>

      {addModalOpen && (
        <ChannelAddModal
          t={t}
          groups={state.groups}
          followedIds={followedIds}
          addInput={addInput}
          selectedGroupIds={addGroupIds}
          addBusy={addBusy}
          refreshing={refreshing}
          addError={addError}
          onChangeInput={setAddInput}
          onToggleGroupId={(groupId) =>
            setAddGroupIds((prev) =>
              prev.includes(groupId)
                ? prev.filter((id) => id !== groupId)
                : [...prev, groupId],
            )
          }
          onSubmit={(e) => void handleAddSubmit(e)}
          onAddStarter={(channelId, groupLabel) =>
            void handleAddChannelDirect(channelId, groupLabel)
          }
          onSaveVideoUrl={() => void handleSaveVideoUrl()}
          onPlayVideoUrl={onPlayVideo}
          onOpenQr={() => void handleOpenQr()}
          onOpenGroups={() => setGroupsModalOpen(true)}
          onImport={() => void handleImport()}
          onClose={() => setAddModalOpen(false)}
        />
      )}

      {groupsModalOpen && (
        <ChannelGroupsModal
          t={t}
          groups={state.groups}
          channels={state.channels}
          onCreateGroup={async (name) => {
            const res = await window.genetta.createYtGroup(name);
            if (res.ok) setState(res.state);
          }}
          onRenameGroup={async (groupId, name) => {
            const res = await window.genetta.renameYtGroup(groupId, name);
            if (res.ok) setState(res.state);
          }}
          onDeleteGroup={async (groupId) => {
            const res = await window.genetta.deleteYtGroup(groupId);
            if (res.ok) {
              setState(res.state);
              if (selectedGroupId === groupId) setSelectedGroupId('');
            }
          }}
          onSetGroupMembers={async (groupId, channelIds) => {
            const res = await window.genetta.setYtGroupMembers(groupId, channelIds);
            if (res.ok) setState(res.state);
          }}
          onClose={() => setGroupsModalOpen(false)}
        />
      )}

      {qrModalOpen && (
        <ChannelQrModal
          t={t}
          busy={qrBusy}
          error={qrError}
          info={qrInfo}
          onClose={handleCloseQr}
        />
      )}
    </main>
  );
}
