import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  REGION_CODES,
  SERVICE_CATALOG,
  localeToDefaultRegion,
} from '../../shared/catalog.js';
import type {
  ContinueWatchingItem,
  HomeLayoutMode,
  ProfileSummary,
  RegionCode,
  ServiceCategory,
  ServiceShortcut,
  ThemeMode,
  WebStatePayload,
} from '../../shared/types.js';
import { ThemeToggle } from './ThemeToggle';
import { ProfileAvatar } from './ProfileAvatar';
import type { TourTarget } from './HomeTour';
import genettaLogo from '../../../assets/brand/genetta-2048.png';

const LAYOUT_LABEL_KEYS: Record<string, string> = {
  single: 'multiview.layoutSingle',
  'split-h': 'multiview.layoutSplitH',
  'split-h-16x9': 'multiview.layoutSplitH169',
  'split-v': 'multiview.layoutSplitV',
  'split-h-70-30': 'multiview.layoutSplitH7030',
  'split-h-30-70': 'multiview.layoutSplitH3070',
  'split-h-16x9-70-30': 'multiview.layoutSplitH1697030',
  'split-h-16x9-30-70': 'multiview.layoutSplitH1693070',
  'split-v-70-30': 'multiview.layoutSplitV7030',
  'triple-cols': 'multiview.layoutTripleCols',
  'triple-16x9': 'multiview.layoutTriple169',
  'focus-side': 'multiview.layoutFocusSide',
  'focus-bottom': 'multiview.layoutFocusBottom',
  quad: 'multiview.layoutQuad',
  'pip-overlay': 'multiview.layoutPipOverlay',
  'pip-overlay-2': 'multiview.layoutPipOverlay2',
};

interface HomeScreenProps {
  profile: ProfileSummary;
  isIncognito: boolean;
  hasMultipleProfiles: boolean;
  webState: WebStatePayload;
  theme: ThemeMode;
  homeLayout: HomeLayoutMode;
  showClock: boolean;
  tourHighlight?: TourTarget | null;
  onToggleTheme: () => void;
  onToggleHomeLayout: () => void;
  onToggleIncognito: (next: boolean) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  onOpenService: (shortcut: ServiceShortcut) => void;
  onOpenRawUrl: (url: string) => void;
  onResumeWatching: (item: ContinueWatchingItem) => void;
  onRemoveContinueWatching: (url: string) => void;
  onLaunchPreset: (presetId: string) => void;
  onDeletePreset: (presetId: string) => void;
  onSwitchTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onControlTabMedia: (tabId: string, action: 'toggle-play' | 'toggle-mute') => void;
  onUpdateShortcuts: (shortcuts: ServiceShortcut[]) => Promise<void>;
  onOpenLiveTv: () => void;
  onSwitchProfile: () => void;
  onOpenSettings: () => void;
  onQuitApp: () => void;
}

function getMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function normalizeSearch(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }
  return `${m}:${String(r).padStart(2, '0')}`;
}

function normalizeTabUrl(raw: string): string {
  try {
    const u = new URL(raw);
    return `${u.origin}${u.pathname.replace(/\/+$/, '')}${u.search}`;
  } catch {
    return raw;
  }
}

export function HomeScreen({
  profile,
  isIncognito,
  hasMultipleProfiles,
  webState,
  theme,
  homeLayout,
  showClock,
  tourHighlight,
  onToggleTheme,
  onToggleHomeLayout,
  onToggleIncognito,
  t,
  onOpenService,
  onOpenRawUrl,
  onResumeWatching,
  onRemoveContinueWatching,
  onLaunchPreset,
  onDeletePreset,
  onSwitchTab,
  onCloseTab,
  onControlTabMedia,
  onUpdateShortcuts,
  onOpenLiveTv,
  onSwitchProfile,
  onOpenSettings,
  onQuitApp,
}: HomeScreenProps) {
  const [reordering, setReordering] = useState(false);
  const [draftShortcuts, setDraftShortcuts] = useState<ServiceShortcut[]>([]);
  const [savingReorder, setSavingReorder] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [editingShortcutIdx, setEditingShortcutIdx] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editCategory, setEditCategory] = useState<ServiceCategory>('custom');
  const [editFavorite, setEditFavorite] = useState(false);
  const [editError, setEditError] = useState('');
  const [clockText, setClockText] = useState('');

  useEffect(() => {
    if (!showClock) {
      setClockText('');
      return;
    }
    const updateClock = () => {
      const now = new Date();
      setClockText(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      );
    };
    updateClock();
    const timer = window.setInterval(updateClock, 15_000);
    return () => window.clearInterval(timer);
  }, [showClock]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const doneBtnRef = useRef<HTMLButtonElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const keepEditingBtnRef = useRef<HTMLButtonElement | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addUrl, setAddUrl] = useState('');
  const [addError, setAddError] = useState('');
  const [catalogRegion, setCatalogRegion] = useState<RegionCode>(() =>
    localeToDefaultRegion(profile.locale),
  );
  const [catalogQuery, setCatalogQuery] = useState('');
  const [incognitoUrl, setIncognitoUrl] = useState('');

  const existingIds = useMemo(
    () => new Set(profile.shortcuts.map((s) => s.id)),
    [profile.shortcuts],
  );

  const globalCatalogOptions = useMemo(
    () =>
      SERVICE_CATALOG.filter(
        (e) =>
          !existingIds.has(e.id) &&
          !e.needsUserUrl &&
          e.regions.includes('global'),
      ),
    [existingIds],
  );

  const regionalCatalogOptions = useMemo(
    () =>
      SERVICE_CATALOG.filter(
        (e) =>
          !existingIds.has(e.id) &&
          !e.needsUserUrl &&
          !e.regions.includes('global') &&
          e.regions.includes(catalogRegion),
      ).sort((a, b) => {
        const aHi = a.highlightLocales?.includes(profile.locale) ? 0 : 1;
        const bHi = b.highlightLocales?.includes(profile.locale) ? 0 : 1;
        return aHi - bHi;
      }),
    [existingIds, catalogRegion, profile.locale],
  );

  const normalizedQuery = normalizeSearch(catalogQuery.trim());
  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    return SERVICE_CATALOG.filter((e) => {
      if (existingIds.has(e.id) || e.needsUserUrl) return false;
      const haystack = normalizeSearch(
        [
          e.name,
          e.url,
          t(`category.${e.category}`),
          ...e.regions.map((r) => t(`region.${r}`)),
        ].join(' '),
      );
      return haystack.includes(normalizedQuery);
    });
  }, [normalizedQuery, existingIds, t]);

  const activeAudioTabs = useMemo(
    () => webState.tabs.filter((tab) => tab.isAudible || tab.isMuted || tab.hasPlayedMedia),
    [webState.tabs],
  );

  const liveTabProgressByUrl = useMemo(() => {
    const map = new Map<string, NonNullable<(typeof webState.tabs)[number]['mediaProgress']>>();
    for (const tab of webState.tabs) {
      if (tab.mediaProgress && tab.url) {
        map.set(normalizeTabUrl(tab.url), tab.mediaProgress);
      }
    }
    return map;
  }, [webState.tabs]);

  const activeShortcuts = reordering ? draftShortcuts : profile.shortcuts;

  const { favoriteShortcuts, videoShortcuts, audioShortcuts } = useMemo(() => {
    const favorites: Array<{ shortcut: ServiceShortcut; index: number }> = [];
    const video: Array<{ shortcut: ServiceShortcut; index: number }> = [];
    const audio: Array<{ shortcut: ServiceShortcut; index: number }> = [];
    activeShortcuts.forEach((shortcut, index) => {
      if (shortcut.isFavorite) {
        favorites.push({ shortcut, index });
      }
      if (shortcut.category === 'music') {
        audio.push({ shortcut, index });
      } else {
        video.push({ shortcut, index });
      }
    });
    return {
      favoriteShortcuts: favorites,
      videoShortcuts: video,
      audioShortcuts: audio,
    };
  }, [activeShortcuts]);

  const showGroupedSections = videoShortcuts.length > 0 && audioShortcuts.length > 0;

  const hasReorderChanges = useMemo(() => {
    if (!reordering) return false;
    if (draftShortcuts.length !== profile.shortcuts.length) return true;
    return draftShortcuts.some((item, i) => {
      const orig = profile.shortcuts[i];
      return (
        !orig ||
        item.id !== orig.id ||
        item.name !== orig.name ||
        item.url !== orig.url ||
        item.category !== orig.category ||
        Boolean(item.isFavorite) !== Boolean(orig.isFavorite)
      );
    });
  }, [reordering, draftShortcuts, profile.shortcuts]);

  const startReordering = () => {
    setDraftShortcuts([...profile.shortcuts]);
    setConfirmingDiscard(false);
    setEditingShortcutIdx(null);
    setDraggedIndex(null);
    setDragOverIndex(null);
    setReordering(true);
    window.requestAnimationFrame(() => {
      const firstCtrl = document.querySelector<HTMLButtonElement>(
        '.reorder-controls button:not(:disabled)',
      );
      if (firstCtrl) {
        firstCtrl.focus();
      } else {
        doneBtnRef.current?.focus();
      }
    });
  };

  const exitReorderClean = () => {
    setReordering(false);
    setDraftShortcuts([]);
    setConfirmingDiscard(false);
    setEditingShortcutIdx(null);
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleCancelReorder = () => {
    if (hasReorderChanges && !confirmingDiscard) {
      setConfirmingDiscard(true);
      window.requestAnimationFrame(() => keepEditingBtnRef.current?.focus());
      return;
    }
    exitReorderClean();
  };

  const handleConfirmReorder = async () => {
    if (savingReorder || !hasReorderChanges) return;
    setSavingReorder(true);
    try {
      await onUpdateShortcuts(draftShortcuts);
      exitReorderClean();
    } finally {
      setSavingReorder(false);
    }
  };

  const openEditShortcut = (index: number) => {
    const item = draftShortcuts[index];
    if (!item) return;
    setEditName(item.name);
    setEditUrl(item.url);
    setEditCategory(item.category);
    setEditFavorite(Boolean(item.isFavorite));
    setEditError('');
    setEditingShortcutIdx(index);
  };

  const handleSaveShortcutEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingShortcutIdx === null) return;
    const orig = draftShortcuts[editingShortcutIdx];
    if (!orig) return;
    const trimmedName = editName.trim();
    if (!trimmedName) {
      setEditError(t('onboarding.nameRequired'));
      return;
    }
    let nextUrl = orig.url;
    if (orig.isCustom) {
      const cUrl = editUrl.trim();
      const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cUrl) ? cUrl : `https://${cUrl}`;
      try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          setEditError(t('common.errorProtocol'));
          return;
        }
        nextUrl = parsed.toString();
      } catch {
        setEditError(t('common.errorInvalidUrl'));
        return;
      }
    }
    setDraftShortcuts((prev) =>
      prev.map((item, idx) =>
        idx === editingShortcutIdx
          ? {
              ...item,
              name: trimmedName,
              url: nextUrl,
              category: editCategory,
              isFavorite: editFavorite,
            }
          : item,
      ),
    );
    setEditingShortcutIdx(null);
    setEditError('');
  };

  useEffect(() => {
    if (!reordering) return;
    const onHomeGamepad = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (editingShortcutIdx !== null) return;
      if (detail === 'back') {
        if (confirmingDiscard) {
          setConfirmingDiscard(false);
        } else {
          handleCancelReorder();
        }
        return;
      }
      if (detail === 'prev-tab') {
        if (confirmingDiscard) {
          keepEditingBtnRef.current?.focus();
        } else if (document.activeElement === cancelBtnRef.current) {
          if (hasReorderChanges) doneBtnRef.current?.focus();
        } else {
          cancelBtnRef.current?.focus();
        }
        return;
      }
      if (detail === 'next-tab') {
        if (confirmingDiscard) {
          keepEditingBtnRef.current?.focus();
        } else if (document.activeElement === doneBtnRef.current || !hasReorderChanges) {
          cancelBtnRef.current?.focus();
        } else {
          doneBtnRef.current?.focus();
        }
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !addModalOpen) {
        if (editingShortcutIdx !== null) {
          e.preventDefault();
          setEditingShortcutIdx(null);
          return;
        }
        e.preventDefault();
        if (confirmingDiscard) {
          setConfirmingDiscard(false);
        } else {
          handleCancelReorder();
        }
      }
    };
    window.addEventListener('genetta:home-gamepad', onHomeGamepad);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('genetta:home-gamepad', onHomeGamepad);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [reordering, addModalOpen, editingShortcutIdx, confirmingDiscard, hasReorderChanges]);

  const swapShortcutIndices = (
    idxA: number,
    idxB: number,
    focusShortcutId?: string,
    preferredDir?: 'up' | 'down',
  ) => {
    const list = reordering ? draftShortcuts : profile.shortcuts;
    if (
      idxA < 0 ||
      idxB < 0 ||
      idxA >= list.length ||
      idxB >= list.length
    ) {
      return;
    }
    const next = [...list];
    const tmp = next[idxA];
    next[idxA] = next[idxB];
    next[idxB] = tmp;
    if (reordering) {
      setDraftShortcuts(next);
      if (focusShortcutId && preferredDir) {
        const altDir = preferredDir === 'up' ? 'down' : 'up';
        window.requestAnimationFrame(() => {
          const safeId = focusShortcutId.replace(/"/g, '\\"');
          const primary = document.querySelector<HTMLButtonElement>(
            `[data-reorder-id="${safeId}"][data-reorder-dir="${preferredDir}"]:not(:disabled)`,
          );
          if (primary) {
            primary.focus();
            return;
          }
          const fallback = document.querySelector<HTMLButtonElement>(
            `[data-reorder-id="${safeId}"][data-reorder-dir="${altDir}"]:not(:disabled)`,
          );
          fallback?.focus();
        });
      }
      return;
    }
    void onUpdateShortcuts(next);
  };

  const moveShortcutToIndex = (fromIdx: number, toIdx: number) => {
    const list = reordering ? draftShortcuts : profile.shortcuts;
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= list.length ||
      toIdx >= list.length
    ) {
      return;
    }
    const next = [...list];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    if (reordering) {
      setDraftShortcuts(next);
      return;
    }
    void onUpdateShortcuts(next);
  };

  const renderShortcutList = (
    items: Array<{ shortcut: ServiceShortcut; index: number }>,
  ) => (
    <div className={`service-list ${homeLayout === 'grid' && !reordering ? 'grid-view' : ''}`}>
      {items.map(({ shortcut, index }, pos) => (
        <div
          key={shortcut.id}
          className={`service-row ${draggedIndex === index ? 'dragging' : ''} ${dragOverIndex === index && draggedIndex !== index ? 'drag-over' : ''}`}
          draggable={reordering}
          onDragStart={(e) => {
            if (!reordering) return;
            setDraggedIndex(index);
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(index));
          }}
          onDragOver={(e) => {
            if (!reordering || draggedIndex === null) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (dragOverIndex !== index) setDragOverIndex(index);
          }}
          onDragLeave={() => {
            if (dragOverIndex === index) setDragOverIndex(null);
          }}
          onDrop={(e) => {
            if (!reordering) return;
            e.preventDefault();
            const from = draggedIndex ?? Number(e.dataTransfer.getData('text/plain'));
            setDraggedIndex(null);
            setDragOverIndex(null);
            if (Number.isFinite(from)) {
              void moveShortcutToIndex(from, index);
            }
          }}
          onDragEnd={() => {
            setDraggedIndex(null);
            setDragOverIndex(null);
          }}
        >
          {reordering && (
            <span className="drag-handle" aria-hidden="true" title={t('home.dragHint')}>
              ⋮⋮
            </span>
          )}
          <button
            type="button"
            className="service-row-btn"
            tabIndex={reordering ? -1 : undefined}
            onClick={() => {
              if (!reordering) onOpenService(shortcut);
            }}
          >
            <span className="service-row-left">
              {shortcut.iconDataUrl ? (
                <img
                  src={shortcut.iconDataUrl}
                  alt=""
                  className="service-icon-img"
                />
              ) : (
                <span className="service-monogram" aria-hidden="true">
                  {getMonogram(shortcut.name)}
                </span>
              )}
              <span className="service-text">
                <span className="service-name">{shortcut.name}</span>
                <span className="service-category">
                  {t(`category.${shortcut.category}`)}
                </span>
              </span>
            </span>
            {!reordering && <span className="service-open-hint">→</span>}
          </button>

          {reordering && (
            <div className="reorder-controls">
              <button
                type="button"
                className="icon-btn"
                data-reorder-id={shortcut.id}
                data-reorder-dir="up"
                disabled={pos === 0}
                title={t('home.moveLeft')}
                aria-label={t('home.moveLeft')}
                onClick={() => {
                  const prevItem = items[pos - 1];
                  if (prevItem) {
                    swapShortcutIndices(index, prevItem.index, shortcut.id, 'up');
                  }
                }}
              >
                ↑
              </button>
              <button
                type="button"
                className="icon-btn"
                data-reorder-id={shortcut.id}
                data-reorder-dir="down"
                disabled={pos === items.length - 1}
                title={t('home.moveRight')}
                aria-label={t('home.moveRight')}
                onClick={() => {
                  const nextItem = items[pos + 1];
                  if (nextItem) {
                    swapShortcutIndices(index, nextItem.index, shortcut.id, 'down');
                  }
                }}
              >
                ↓
              </button>
              <button
                type="button"
                className={`icon-btn fav-star-btn ${shortcut.isFavorite ? 'active' : ''}`}
                title={t('home.favoriteToggle')}
                aria-label={t('home.favoriteToggle')}
                onClick={() => {
                  setDraftShortcuts((prev) =>
                    prev.map((s, i) =>
                      i === index ? { ...s, isFavorite: !s.isFavorite } : s,
                    ),
                  );
                }}
              >
                {shortcut.isFavorite ? '★' : '☆'}
              </button>
              <button
                type="button"
                className="icon-btn"
                title={t('home.editShortcut')}
                aria-label={t('home.editShortcut')}
                onClick={() => openEditShortcut(index)}
              >
                ✎
              </button>
              <button
                type="button"
                className="icon-btn danger"
                title={t('common.delete')}
                aria-label={t('common.delete')}
                onClick={() => {
                  void removeShortcut(index);
                }}
              >
                ✕
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );

  const removeShortcut = (index: number) => {
    if (reordering) {
      setDraftShortcuts((prev) => prev.filter((_, i) => i !== index));
      return;
    }
    const next = profile.shortcuts.filter((_, i) => i !== index);
    void onUpdateShortcuts(next);
  };

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cName = addName.trim();
    const cUrl = addUrl.trim();
    if (!cName || !cUrl) {
      setAddError(t('common.errorInvalidUrl'));
      return;
    }
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cUrl) ? cUrl : `https://${cUrl}`;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        setAddError(t('common.errorProtocol'));
        return;
      }
      const shortcut: ServiceShortcut = {
        id: `custom-${Date.now()}`,
        name: cName,
        url: parsed.toString(),
        category: 'custom',
        accentColor: '#E14C79',
        isCustom: true,
      };
      await onUpdateShortcuts([...profile.shortcuts, shortcut]);
      setAddName('');
      setAddUrl('');
      setAddError('');
      setAddModalOpen(false);
    } catch {
      setAddError(t('common.errorInvalidUrl'));
    }
  };

  const handleQuickCatalogAdd = async (entry: (typeof SERVICE_CATALOG)[number]) => {
    const shortcut: ServiceShortcut = {
      id: entry.id,
      name: entry.name,
      url: entry.url,
      category: entry.category,
      accentColor: entry.accentColor,
    };
    await onUpdateShortcuts([...profile.shortcuts, shortcut]);
  };

  return (
    <div className={`screen ${reordering ? 'reordering-active' : ''}`}>
      <header className="topbar">
        <div className="brand-row">
          <img src={genettaLogo} alt="TPP Genetta" className="brand-logo" />
          <h1 className="app-title">{t('app.name')}</h1>
          <span className="profile-label profile-label-row">
            {!isIncognito && (
              <ProfileAvatar
                name={profile.name}
                color={profile.avatarColor}
                icon={profile.avatarIcon}
                imageDataUrl={profile.avatarImageDataUrl}
                size="sm"
              />
            )}
            <span>{isIncognito ? t('incognito.label') : profile.name}</span>
            {!isIncognito && profile.isKids && (
              <span className="kids-label">{t('profile.kidsBadge')}</span>
            )}
          </span>
        </div>

        <div className="topbar-actions">
          {!isIncognito && (
            <>
              <span
                className={`row-inline ${tourHighlight === 'actions' ? 'tour-highlight' : ''}`}
                data-tour="actions"
              >
                <button
                  type="button"
                  className="primary"
                  disabled={reordering}
                  onClick={() => {
                    setAddError('');
                    setAddModalOpen(true);
                  }}
                >
                  + {t('home.addUrl')}
                </button>
                {!profile.isKids && (
                  <button
                    type="button"
                    disabled={reordering}
                    onClick={onOpenLiveTv}
                  >
                    {t('m3u.navButton')}
                  </button>
                )}
                {!reordering && (
                  <button type="button" onClick={startReordering}>
                    {t('home.reorder')}
                  </button>
                )}
              </span>
              <span
                className={`row-inline ${tourHighlight === 'profiles' ? 'tour-highlight' : ''}`}
                data-tour="profiles"
              >
                <button type="button" disabled={reordering} onClick={onSwitchProfile}>
                  {hasMultipleProfiles ? t('profile.switch') : t('profile.new')}
                </button>
                <button
                  type="button"
                  className={isIncognito ? 'primary' : ''}
                  disabled={reordering}
                  onClick={() => onToggleIncognito(!isIncognito)}
                >
                  {isIncognito ? t('incognito.exit') : t('incognito.enter')}
                </button>
              </span>
            </>
          )}
          {isIncognito && (
            <>
              <button type="button" onClick={onOpenLiveTv}>
                {t('m3u.navButton')}
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => onToggleIncognito(false)}
              >
                {t('incognito.exit')}
              </button>
            </>
          )}
          <button
            type="button"
            className={tourHighlight === 'settings' ? 'tour-highlight' : ''}
            data-tour="settings"
            disabled={reordering}
            onClick={onOpenSettings}
          >
            {t('home.settings')}
          </button>
          <button
            type="button"
            className="icon-btn"
            disabled={reordering}
            title={homeLayout === 'grid' ? t('home.viewList') : t('home.viewGrid')}
            aria-label={homeLayout === 'grid' ? t('home.viewList') : t('home.viewGrid')}
            onClick={onToggleHomeLayout}
          >
            {homeLayout === 'grid' ? (
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
              </svg>
            )}
          </button>
          <ThemeToggle
            theme={theme}
            label={`${t('settings.theme')}: ${t(theme === 'dark' ? 'settings.themeOled' : theme === 'oled' ? 'settings.themeLight' : 'settings.themeDark')}`}
            onToggle={onToggleTheme}
          />
          {showClock && clockText && (
            <span className="home-clock" aria-label={clockText}>
              {clockText}
            </span>
          )}
          <button
            type="button"
            className="icon-btn quit-btn"
            disabled={reordering}
            title={t('app.quit')}
            aria-label={t('app.quit')}
            onClick={onQuitApp}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2v10" />
              <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
            </svg>
          </button>
        </div>
      </header>

      {reordering && (
        <p className="field-hint" style={{ marginTop: '-12px', marginBottom: '16px' }}>
          {t('home.editDeleteHint')} {t('home.dragHint')}
        </p>
      )}

      {webState.tabs.length > 0 && (
        <div className="open-tabs-bar">
          <span className="field-hint">
            {t('tabs.openTabs', { count: webState.tabs.length, max: webState.maxTabs })}
          </span>
          {webState.tabs.map((tab) => (
            <div
              key={tab.id}
              className={`tab-item ${tab.id === webState.activeTabId ? 'active' : ''}`}
            >
              <button
                type="button"
                className="tab-item-main"
                title={tab.url}
                onClick={() => onSwitchTab(tab.id)}
              >
                {tab.title}
              </button>
              <button
                type="button"
                className="tab-item-close"
                title={t('tabs.closeTab')}
                aria-label={t('tabs.closeTab')}
                onClick={() => onCloseTab(tab.id)}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {activeAudioTabs.length > 0 && (
        <section className="audio-strip" aria-label={t('audio.nowPlaying')}>
          {activeAudioTabs.map((tab) => {
            const prog = tab.mediaProgress ?? null;
            const isPlaying = prog ? !prog.paused : tab.isAudible;
            const pct =
              prog && !prog.isLive && prog.duration > 0
                ? Math.max(0, Math.min(100, (prog.currentTime / prog.duration) * 100))
                : null;
            const timeLabel = prog
              ? prog.isLive
                ? `● ${formatDuration(prog.currentTime)}`
                : prog.duration > 0
                  ? `${formatDuration(prog.currentTime)} / ${formatDuration(prog.duration)}`
                  : null
              : null;
            return (
              <div key={tab.id} className="audio-strip-row">
                <div className="audio-strip-main">
                  <div className="audio-strip-head">
                    <button
                      type="button"
                      className="audio-strip-title"
                      title={tab.url}
                      onClick={() => onSwitchTab(tab.id)}
                    >
                      <span className="tab-audio-dot" aria-hidden="true">
                        {tab.isMuted ? '🔇' : isPlaying ? '♪' : '⏸'}
                      </span>
                      <span>{tab.title}</span>
                    </button>
                    {timeLabel && <span className="audio-strip-time">{timeLabel}</span>}
                  </div>
                  {pct !== null && (
                    <div className="audio-strip-progress" aria-hidden="true">
                      <div
                        className="audio-strip-progress-fill"
                        style={{ width: `${pct.toFixed(2)}%` }}
                      />
                    </div>
                  )}
                </div>
                <div className="row-inline">
                  <button
                    type="button"
                    className="web-nav-btn"
                    onClick={() => onControlTabMedia(tab.id, 'toggle-play')}
                  >
                    {isPlaying ? t('media.pause') : t('media.play')}
                  </button>
                  <button
                    type="button"
                    className="web-nav-btn"
                    onClick={() => onControlTabMedia(tab.id, 'toggle-mute')}
                  >
                    {tab.isMuted ? t('audio.unmute') : t('audio.mute')}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {isIncognito && (
        <section className="incognito-banner">
          <span className="field-hint">{t('incognito.notice')}</span>
          <form
            className="row-inline"
            onSubmit={(e) => {
              e.preventDefault();
              if (!incognitoUrl.trim()) return;
              onOpenRawUrl(incognitoUrl);
              setIncognitoUrl('');
            }}
          >
            <input
              type="text"
              style={{ flex: '1 1 260px' }}
              value={incognitoUrl}
              onChange={(e) => setIncognitoUrl(e.target.value)}
              placeholder={t('incognito.openUrlPlaceholder')}
              aria-label={t('incognito.openUrlPlaceholder')}
            />
            <button type="submit" className="primary">
              {t('home.openHint')}
            </button>
          </form>
        </section>
      )}

      {!isIncognito && profile.continueWatching.length > 0 && !reordering && (
        <section className="continue-section" aria-label={t('home.continueWatching')}>
          <h2 className="section-title">{t('home.continueWatching')}</h2>
          <div className="continue-list">
            {profile.continueWatching.map((item) => {
              const live = liveTabProgressByUrl.get(normalizeTabUrl(item.url));
              const displayPos =
                live && !live.isLive && live.duration > 0
                  ? live.currentTime
                  : item.positionSec;
              const displayDur =
                live && !live.isLive && live.duration > 0
                  ? live.duration
                  : item.durationSec;
              const pct = Math.max(
                0,
                Math.min(100, (displayPos / Math.max(1, displayDur)) * 100),
              );
              return (
                <div key={item.url} className="continue-row">
                  <button
                    type="button"
                    className="continue-btn"
                    title={item.url}
                    onClick={() => onResumeWatching(item)}
                  >
                    <div className="continue-text">
                      <span className="service-name">{item.title}</span>
                      <span className="continue-meta">
                        {item.domain} · {formatDuration(displayPos)} /{' '}
                        {formatDuration(displayDur)}
                      </span>
                    </div>
                    <div className="continue-progress" aria-hidden="true">
                      <div
                        className="continue-progress-fill"
                        style={{ width: `${pct.toFixed(2)}%` }}
                      />
                    </div>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title={t('home.removeContinueWatching')}
                    aria-label={t('home.removeContinueWatching')}
                    onClick={() => onRemoveContinueWatching(item.url)}
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!isIncognito &&
        !profile.isKids &&
        profile.multiViewPresets.length > 0 &&
        !reordering && (
          <section className="continue-section" aria-label={t('multiview.savedScenes')}>
            <h2 className="section-title">{t('multiview.savedScenes')}</h2>
            <div className="scene-grid">
              {profile.multiViewPresets.map((preset) => {
                const layoutKey = LAYOUT_LABEL_KEYS[preset.layout] ?? 'multiview.title';
                const summary =
                  preset.titles && preset.titles.length > 0
                    ? preset.titles.join(' · ')
                    : preset.urls.join(' · ');
                return (
                  <div key={preset.id} className="scene-card">
                    <button
                      type="button"
                      className="scene-card-main"
                      title={summary}
                      onClick={() => onLaunchPreset(preset.id)}
                    >
                      <div className="scene-card-head">
                        <span className="scene-card-title">{preset.name}</span>
                        <span className="scene-card-badge">
                          {t('multiview.screensCount', { count: preset.urls.length })}
                        </span>
                      </div>
                      <span className="scene-card-layout">{t(layoutKey)}</span>
                      <span className="scene-card-meta">{summary}</span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn scene-card-del"
                      title={t('multiview.deleteScene')}
                      aria-label={t('multiview.deleteScene')}
                      onClick={() => onDeletePreset(preset.id)}
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

      {!reordering && favoriteShortcuts.length > 0 && (
        <section className="home-group">
          <h2 className="section-title">★ {t('home.favorites')}</h2>
          {renderShortcutList(favoriteShortcuts)}
        </section>
      )}

      {profile.shortcuts.length === 0 ? (
        <div className="empty-state">
          <p className="muted-text">{t('home.empty')}</p>
          <button
            type="button"
            className="primary"
            onClick={() => setAddModalOpen(true)}
          >
            {t('home.openCatalog')}
          </button>
        </div>
      ) : showGroupedSections ? (
        <main
          className={`home-groups ${tourHighlight === 'services' ? 'tour-highlight' : ''}`}
          data-tour="services"
        >
          <section className="home-group">
            <h2 className="section-title">{t('home.sectionVideo')}</h2>
            {renderShortcutList(videoShortcuts)}
          </section>
          <section className="home-group">
            <h2 className="section-title">{t('home.sectionAudio')}</h2>
            {renderShortcutList(audioShortcuts)}
          </section>
        </main>
      ) : (
        <main
          className={tourHighlight === 'services' ? 'tour-highlight' : ''}
          data-tour="services"
        >
          {renderShortcutList(
            profile.shortcuts.map((shortcut, index) => ({ shortcut, index })),
          )}
        </main>
      )}

      {addModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-panel">
            <div className="modal-header">
              <h2>{t('home.addUrlTitle')}</h2>
              <button
                type="button"
                onClick={() => {
                  setCatalogQuery('');
                  setAddModalOpen(false);
                }}
              >
                {t('common.close')}
              </button>
            </div>

            <form className="field" onSubmit={handleAddCustom}>
              <label>{t('onboarding.customUrlHeading')}</label>
              <div className="row-inline">
                <input
                  type="text"
                  style={{ flex: '1 1 160px' }}
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  placeholder={t('onboarding.customNamePlaceholder')}
                />
                <input
                  type="url"
                  style={{ flex: '2 1 240px' }}
                  value={addUrl}
                  onChange={(e) => setAddUrl(e.target.value)}
                  placeholder={t('onboarding.customUrlPlaceholder')}
                />
                <button type="submit" className="primary">
                  {t('common.add')}
                </button>
              </div>
              {addError && <p className="error-text">{addError}</p>}
            </form>

            <div className="section-block">
              <div className="search-field">
                <span className="search-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="7" />
                    <line x1="20" y1="20" x2="16.2" y2="16.2" />
                  </svg>
                </span>
                <input
                  type="search"
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                  placeholder={t('catalog.searchPlaceholder')}
                  aria-label={t('catalog.searchPlaceholder')}
                />
                {catalogQuery && (
                  <button
                    type="button"
                    className="search-clear"
                    aria-label={t('common.close')}
                    onClick={() => setCatalogQuery('')}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {normalizedQuery ? (
              <div className="section-block">
                {searchResults.length === 0 ? (
                  <p className="field-hint" style={{ margin: 0 }}>
                    {t('catalog.noResults')}
                  </p>
                ) : (
                  <div className="catalog-list">
                    {searchResults.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        className="catalog-item"
                        onClick={() => {
                          void handleQuickCatalogAdd(entry);
                        }}
                      >
                        <strong>{entry.name}</strong>
                        <span className="service-category">
                          {t(`category.${entry.category}`)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                {globalCatalogOptions.length > 0 && (
                  <div className="section-block">
                    <h3 className="catalog-section-title">{t('region.global')}</h3>
                    <div className="catalog-list">
                      {globalCatalogOptions.map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          className="catalog-item"
                          onClick={() => {
                            void handleQuickCatalogAdd(entry);
                          }}
                        >
                          <strong>{entry.name}</strong>
                          <span className="service-category">{t(`category.${entry.category}`)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="section-block">
                  <div className="row-inline" style={{ justifyContent: 'space-between' }}>
                    <h3 className="catalog-section-title">{t(`region.${catalogRegion}`)}</h3>
                    <select
                      style={{ width: 'auto' }}
                      aria-label={t('onboarding.regionFilterLabel')}
                      value={catalogRegion}
                      onChange={(e) => setCatalogRegion(e.target.value as RegionCode)}
                    >
                      {REGION_CODES.filter((r) => r !== 'global').map((r) => (
                        <option key={r} value={r}>
                          {t(`region.${r}`)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {regionalCatalogOptions.length > 0 && (
                    <div className="catalog-list">
                      {regionalCatalogOptions.map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          className="catalog-item"
                          onClick={() => {
                            void handleQuickCatalogAdd(entry);
                          }}
                        >
                          <strong>{entry.name}</strong>
                          <span className="service-category">{t(`category.${entry.category}`)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {editingShortcutIdx !== null && draftShortcuts[editingShortcutIdx] && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t('home.editShortcut')}
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingShortcutIdx(null);
          }}
        >
          <form
            className="modal-panel narrow"
            onSubmit={handleSaveShortcutEdit}
          >
            <div className="modal-header">
              <h2>{t('home.editShortcut')}</h2>
              <button type="button" onClick={() => setEditingShortcutIdx(null)}>
                {t('common.cancel')}
              </button>
            </div>
            <div className="field">
              <label htmlFor="edit-shortcut-name">{t('onboarding.nameLabel')}</label>
              <input
                id="edit-shortcut-name"
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            {draftShortcuts[editingShortcutIdx].isCustom && (
              <div className="field">
                <label htmlFor="edit-shortcut-url">URL</label>
                <input
                  id="edit-shortcut-url"
                  type="url"
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="edit-shortcut-cat">{t('home.shortcutCategory')}</label>
              <select
                id="edit-shortcut-cat"
                aria-label={t('home.shortcutCategory')}
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value as ServiceCategory)}
              >
                <option value="movies">{t('category.movies')}</option>
                <option value="live">{t('category.live')}</option>
                <option value="sports">{t('category.sports')}</option>
                <option value="anime">{t('category.anime')}</option>
                <option value="music">{t('category.music')}</option>
                <option value="selfhosted">{t('category.selfhosted')}</option>
                <option value="custom">{t('category.custom')}</option>
              </select>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={editFavorite}
                onChange={(e) => setEditFavorite(e.target.checked)}
              />
              <span>{t('home.favoriteToggle')}</span>
            </label>
            {editError && <p className="field-error">{editError}</p>}
            <div className="modal-footer">
              <button type="button" onClick={() => setEditingShortcutIdx(null)}>
                {t('common.cancel')}
              </button>
              <button type="submit" className="primary">
                {t('common.save')}
              </button>
            </div>
          </form>
        </div>
      )}

      {reordering && (
        <div
          className="reorder-dock"
          role="toolbar"
          aria-label={t('home.reorder')}
        >
          {confirmingDiscard ? (
            <>
              <span className="reorder-dock-msg">
                {t('home.discardReorderConfirm')}
              </span>
              <button
                ref={keepEditingBtnRef}
                type="button"
                className="reorder-dock-btn"
                onClick={() => setConfirmingDiscard(false)}
              >
                {t('home.keepEditing')}
              </button>
              <button
                type="button"
                className="danger reorder-dock-btn"
                onClick={exitReorderClean}
              >
                {t('home.discardChanges')}
              </button>
            </>
          ) : (
            <>
              <button
                ref={cancelBtnRef}
                type="button"
                className="reorder-dock-btn"
                disabled={savingReorder}
                onClick={handleCancelReorder}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
                <span>{t('common.cancel')}</span>
              </button>
              <button
                ref={doneBtnRef}
                type="button"
                className="primary reorder-dock-btn"
                disabled={savingReorder || !hasReorderChanges}
                onClick={() => {
                  void handleConfirmReorder();
                }}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>{t('common.done')}</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
