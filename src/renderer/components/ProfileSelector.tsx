import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  ProfileSummary,
  ThemeMode,
  UpdateProfileInput,
} from '../../shared/types.js';
import { ThemeToggle } from './ThemeToggle';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfileEditModal } from './ProfileEditModal';
import genettaLogo from '../../../assets/brand/genetta-2048.png';

interface ProfileSelectorProps {
  profiles: ProfileSummary[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onEnterIncognito: () => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  onSelect: (profileId: string, pin?: string) => Promise<{ ok: boolean; error?: string }>;
  onDelete: (profileId: string, pin?: string) => Promise<{ ok: boolean; error?: string }>;
  onUpdateProfile: (
    profileId: string,
    input: UpdateProfileInput,
  ) => Promise<{ ok: boolean; error?: string }>;
  onReorderProfiles: (orderedIds: string[]) => Promise<void>;
  onCreateNew: () => void;
  onOpenSettings: () => void;
  onQuitApp: () => void;
}

export function ProfileSelector({
  profiles,
  theme,
  onToggleTheme,
  onEnterIncognito,
  t,
  onSelect,
  onDelete,
  onUpdateProfile,
  onReorderProfiles,
  onCreateNew,
  onOpenSettings,
  onQuitApp,
}: ProfileSelectorProps) {
  const [managing, setManaging] = useState(false);
  const [draftProfiles, setDraftProfiles] = useState<ProfileSummary[]>([]);
  const [savingManage, setSavingManage] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [editingProfile, setEditingProfile] = useState<ProfileSummary | null>(null);

  const [pinProfile, setPinProfile] = useState<ProfileSummary | null>(null);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<ProfileSummary | null>(null);
  const [deletePin, setDeletePin] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const doneBtnRef = useRef<HTMLButtonElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const keepEditingBtnRef = useRef<HTMLButtonElement | null>(null);

  // Keep draft profiles synced when a profile is edited or deleted during Manage mode,
  // preserving the current unsaved draft order.
  useEffect(() => {
    if (!managing) return;
    const byId = new Map(profiles.map((p) => [p.id, p]));
    setDraftProfiles((prev) => {
      const updated = prev
        .map((p) => byId.get(p.id))
        .filter((p): p is ProfileSummary => Boolean(p));
      const seen = new Set(updated.map((p) => p.id));
      for (const p of profiles) {
        if (!seen.has(p.id)) updated.push(p);
      }
      return updated;
    });
  }, [profiles, managing]);

  const activeProfiles = managing ? draftProfiles : profiles;

  const hasOrderChanges = useMemo(() => {
    if (!managing) return false;
    if (draftProfiles.length !== profiles.length) return true;
    return draftProfiles.some((item, i) => profiles[i]?.id !== item.id);
  }, [managing, draftProfiles, profiles]);

  const startManaging = () => {
    setDraftProfiles([...profiles]);
    setConfirmingDiscard(false);
    setEditingProfile(null);
    setDraggedIndex(null);
    setDragOverIndex(null);
    setManaging(true);
    window.requestAnimationFrame(() => {
      const firstCtrl = document.querySelector<HTMLButtonElement>(
        '.profile-manage-controls button:not(:disabled)',
      );
      if (firstCtrl) firstCtrl.focus();
      else cancelBtnRef.current?.focus();
    });
  };

  const exitManageClean = () => {
    setManaging(false);
    setDraftProfiles([]);
    setConfirmingDiscard(false);
    setDraggedIndex(null);
    setDragOverIndex(null);
    setEditingProfile(null);
  };

  const handleCancelManage = () => {
    if (hasOrderChanges) {
      setConfirmingDiscard(true);
      window.requestAnimationFrame(() => keepEditingBtnRef.current?.focus());
      return;
    }
    exitManageClean();
  };

  const handleConfirmManage = async () => {
    if (!hasOrderChanges) {
      exitManageClean();
      return;
    }
    setSavingManage(true);
    try {
      await onReorderProfiles(draftProfiles.map((p) => p.id));
      exitManageClean();
    } finally {
      setSavingManage(false);
    }
  };

  useEffect(() => {
    if (!managing) return;
    const onHomeGamepad = (e: Event) => {
      if (editingProfile || deleteTarget || pinProfile) return;
      const detail = (e as CustomEvent<string>).detail;
      if (detail === 'back') {
        if (confirmingDiscard) setConfirmingDiscard(false);
        else handleCancelManage();
        return;
      }
      if (detail === 'prev-tab') {
        if (confirmingDiscard) keepEditingBtnRef.current?.focus();
        else if (document.activeElement === cancelBtnRef.current && hasOrderChanges) {
          doneBtnRef.current?.focus();
        } else {
          cancelBtnRef.current?.focus();
        }
        return;
      }
      if (detail === 'next-tab') {
        if (confirmingDiscard) keepEditingBtnRef.current?.focus();
        else if (document.activeElement === doneBtnRef.current || !hasOrderChanges) {
          cancelBtnRef.current?.focus();
        } else {
          doneBtnRef.current?.focus();
        }
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !editingProfile && !deleteTarget && !pinProfile) {
        e.preventDefault();
        if (confirmingDiscard) setConfirmingDiscard(false);
        else handleCancelManage();
      }
    };
    window.addEventListener('genetta:home-gamepad', onHomeGamepad);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('genetta:home-gamepad', onHomeGamepad);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [managing, editingProfile, deleteTarget, pinProfile, confirmingDiscard, hasOrderChanges]);

  const swapProfileIndices = (
    idxA: number,
    idxB: number,
    focusProfileId: string,
    preferredDir: 'left' | 'right',
  ) => {
    if (
      idxA < 0 ||
      idxB < 0 ||
      idxA >= draftProfiles.length ||
      idxB >= draftProfiles.length
    ) {
      return;
    }
    const next = [...draftProfiles];
    const tmp = next[idxA];
    next[idxA] = next[idxB];
    next[idxB] = tmp;
    setDraftProfiles(next);

    const altDir = preferredDir === 'left' ? 'right' : 'left';
    window.requestAnimationFrame(() => {
      const safeId = focusProfileId.replace(/"/g, '\\"');
      const primary = document.querySelector<HTMLButtonElement>(
        `[data-profile-reorder-id="${safeId}"][data-profile-reorder-dir="${preferredDir}"]:not(:disabled)`,
      );
      if (primary) {
        primary.focus();
        return;
      }
      const fallback = document.querySelector<HTMLButtonElement>(
        `[data-profile-reorder-id="${safeId}"][data-profile-reorder-dir="${altDir}"]:not(:disabled)`,
      );
      fallback?.focus();
    });
  };

  const moveProfileToIndex = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= draftProfiles.length ||
      toIdx >= draftProfiles.length
    ) {
      return;
    }
    const next = [...draftProfiles];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setDraftProfiles(next);
  };

  const handleTileClick = async (profile: ProfileSummary) => {
    if (managing) return;
    if (profile.hasPin) {
      setPinProfile(profile);
      setPinValue('');
      setPinError('');
      return;
    }
    await onSelect(profile.id);
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinProfile) return;
    const res = await onSelect(pinProfile.id, pinValue);
    if (!res.ok) {
      setPinError(t('profile.pinWrong'));
      setPinValue('');
      return;
    }
    setPinProfile(null);
    setPinValue('');
    setPinError('');
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    const res = await onDelete(deleteTarget.id, deleteTarget.hasPin ? deletePin : undefined);
    if (!res.ok) {
      setDeleteError(t('profile.pinWrong'));
      setDeletePin('');
      return;
    }
    setDeleteTarget(null);
    setDeletePin('');
    setDeleteError('');
    if (profiles.length <= 1) {
      exitManageClean();
    }
  };

  const nextThemeLabel =
    theme === 'dark'
      ? t('settings.themeOled')
      : theme === 'oled'
        ? t('settings.themeLight')
        : t('settings.themeDark');

  return (
    <div className={`centered-screen ${managing ? 'reordering-active' : ''}`}>
      <div className="profile-selector-inner">
        <div className="brand-row" style={{ marginBottom: '8px' }}>
          <img src={genettaLogo} alt="TPP Genetta" className="brand-logo" />
          <h1 className="app-title">{t('app.name')}</h1>
        </div>
        <h2 className="hero-title" style={{ marginBottom: managing ? '8px' : '24px' }}>
          {t('profile.selectTitle')}
        </h2>
        {managing && (
          <p className="field-hint" style={{ marginBottom: '20px' }}>
            {t('profile.manageHint')}
          </p>
        )}

        <div className="profile-list">
          {activeProfiles.map((profile, idx) => (
            <div
              key={profile.id}
              className={`profile-item-wrap ${managing && draggedIndex === idx ? 'dragging' : ''} ${managing && dragOverIndex === idx && draggedIndex !== idx ? 'drag-over' : ''}`}
              draggable={managing}
              onDragStart={(e) => {
                if (!managing) return;
                setDraggedIndex(idx);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(idx));
              }}
              onDragOver={(e) => {
                if (!managing || draggedIndex === null) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverIndex !== idx) setDragOverIndex(idx);
              }}
              onDragLeave={() => {
                if (dragOverIndex === idx) setDragOverIndex(null);
              }}
              onDrop={(e) => {
                if (!managing) return;
                e.preventDefault();
                const from = draggedIndex ?? Number(e.dataTransfer.getData('text/plain'));
                setDraggedIndex(null);
                setDragOverIndex(null);
                if (Number.isFinite(from)) moveProfileToIndex(from, idx);
              }}
              onDragEnd={() => {
                setDraggedIndex(null);
                setDragOverIndex(null);
              }}
            >
              <button
                type="button"
                className="profile-item"
                tabIndex={managing ? -1 : undefined}
                onClick={() => {
                  void handleTileClick(profile);
                }}
              >
                <ProfileAvatar
                  name={profile.name}
                  color={profile.avatarColor}
                  icon={profile.avatarIcon}
                  imageDataUrl={profile.avatarImageDataUrl}
                  size="lg"
                />
                <div className="profile-item-name">{profile.name}</div>
                {(profile.isKids || profile.hasPin) && (
                  <div className="profile-meta">
                    {profile.isKids && (
                      <span className="kids-label">{t('profile.kidsBadge')}</span>
                    )}
                    {profile.hasPin && <span aria-label="PIN">🔒</span>}
                  </div>
                )}
              </button>

              {managing && (
                <div className="profile-manage-controls">
                  <button
                    type="button"
                    className="icon-btn"
                    data-profile-reorder-id={profile.id}
                    data-profile-reorder-dir="left"
                    disabled={idx === 0}
                    title={t('home.moveLeft')}
                    aria-label={t('home.moveLeft')}
                    onClick={() => swapProfileIndices(idx, idx - 1, profile.id, 'left')}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    data-profile-reorder-id={profile.id}
                    data-profile-reorder-dir="right"
                    disabled={idx === activeProfiles.length - 1}
                    title={t('home.moveRight')}
                    aria-label={t('home.moveRight')}
                    onClick={() => swapProfileIndices(idx, idx + 1, profile.id, 'right')}
                  >
                    →
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title={t('profile.edit')}
                    aria-label={t('profile.edit')}
                    onClick={() => setEditingProfile(profile)}
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    title={t('common.delete')}
                    aria-label={t('common.delete')}
                    onClick={() => {
                      setDeleteTarget(profile);
                      setDeletePin('');
                      setDeleteError('');
                    }}
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          ))}

          {!managing && (
            <div className="profile-item-wrap">
              <button type="button" className="profile-item" onClick={onCreateNew}>
                <div className="profile-avatar">+</div>
                <div className="profile-item-name">{t('profile.new')}</div>
              </button>
            </div>
          )}
        </div>

        <div className="row-inline" style={{ marginTop: '16px' }}>
          {profiles.length > 0 && !managing && (
            <button type="button" onClick={startManaging}>
              {t('profile.manage')}
            </button>
          )}
          <button type="button" disabled={managing} onClick={onEnterIncognito}>
            {t('incognito.enter')}
          </button>
          <button type="button" disabled={managing} onClick={onOpenSettings}>
            {t('home.settings')}
          </button>
          <ThemeToggle
            theme={theme}
            disabled={managing}
            label={`${t('settings.theme')}: ${nextThemeLabel}`}
            onToggle={onToggleTheme}
          />
          <button
            type="button"
            className="quit-btn"
            disabled={managing}
            title={t('app.quit')}
            aria-label={t('app.quit')}
            onClick={onQuitApp}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ marginInlineEnd: '6px', verticalAlign: '-2px' }}>
              <path d="M12 2v10" />
              <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
            </svg>
            <span>{t('app.quit')}</span>
          </button>
        </div>
      </div>

      {managing && (
        <div
          className="reorder-dock"
          role="toolbar"
          aria-label={t('profile.manage')}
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
                onClick={exitManageClean}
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
                disabled={savingManage}
                onClick={handleCancelManage}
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
                disabled={savingManage || !hasOrderChanges}
                onClick={() => {
                  void handleConfirmManage();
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

      {editingProfile && (
        <ProfileEditModal
          profile={editingProfile}
          isUnlockedActive={false}
          t={t}
          onSave={onUpdateProfile}
          onClose={() => setEditingProfile(null)}
        />
      )}

      {pinProfile && (
        <div className="modal-backdrop">
          <form className="modal-panel narrow" onSubmit={handlePinSubmit}>
            <div className="modal-header">
              <h2>{t('profile.pinTitle', { name: pinProfile.name })}</h2>
            </div>
            <div className="field">
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                value={pinValue}
                onChange={(e) => setPinValue(e.target.value)}
                placeholder={t('profile.pinPlaceholder')}
              />
            </div>
            {pinError && <p className="error-text">{pinError}</p>}
            <div className="modal-footer">
              <button
                type="button"
                onClick={() => {
                  setPinProfile(null);
                  setPinValue('');
                  setPinError('');
                }}
              >
                {t('common.cancel')}
              </button>
              <button type="submit" className="primary">
                {t('profile.unlock')}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-backdrop">
          <form className="modal-panel narrow" onSubmit={handleConfirmDelete}>
            <div className="modal-header">
              <h2>{t('profile.deleteTitle')}</h2>
            </div>
            <p className="muted-text">
              {t('profile.deleteConfirm', { name: deleteTarget.name })}
            </p>
            {deleteTarget.hasPin && (
              <div className="field">
                <label>{t('profile.pinTitle', { name: deleteTarget.name })}</label>
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  value={deletePin}
                  onChange={(e) => setDeletePin(e.target.value)}
                  placeholder={t('profile.pinPlaceholder')}
                />
              </div>
            )}
            {deleteError && <p className="error-text">{deleteError}</p>}
            <div className="modal-footer">
              <button type="button" onClick={() => setDeleteTarget(null)}>
                {t('common.cancel')}
              </button>
              <button type="submit" className="danger">
                {t('common.delete')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
