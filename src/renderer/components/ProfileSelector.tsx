import React, { useState } from 'react';
import type { ProfileSummary, ThemeMode } from '../../shared/types.js';
import { ThemeToggle } from './ThemeToggle';
import { ProfileAvatar } from './ProfileAvatar';
import genettaLogo from '../../../assets/brand/genetta-2048.png';

interface ProfileSelectorProps {
  profiles: ProfileSummary[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onEnterIncognito: () => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  onSelect: (profileId: string, pin?: string) => Promise<{ ok: boolean; error?: string }>;
  onDelete: (profileId: string, pin?: string) => Promise<{ ok: boolean; error?: string }>;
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
  onCreateNew,
  onOpenSettings,
  onQuitApp,
}: ProfileSelectorProps) {
  const [managing, setManaging] = useState(false);
  const [pinProfile, setPinProfile] = useState<ProfileSummary | null>(null);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<ProfileSummary | null>(null);
  const [deletePin, setDeletePin] = useState('');
  const [deleteError, setDeleteError] = useState('');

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
    setManaging(false);
  };

  return (
    <div className="centered-screen">
      <div className="profile-selector-inner">
        <div className="brand-row" style={{ marginBottom: '8px' }}>
          <img src={genettaLogo} alt="TPP Genetta" className="brand-logo" />
          <h1 className="app-title">{t('app.name')}</h1>
        </div>
        <h2 className="hero-title" style={{ marginBottom: '24px' }}>
          {t('profile.selectTitle')}
        </h2>

      <div className="profile-list">
        {profiles.map((profile) => {
          return (
            <div key={profile.id} className="profile-item-wrap">
              <button
                type="button"
                className="profile-item"
                onClick={() => {
                  void handleTileClick(profile);
                }}
              >
                <ProfileAvatar
                  name={profile.name}
                  color={profile.avatarColor}
                  icon={profile.avatarIcon}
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
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    setDeleteTarget(profile);
                    setDeletePin('');
                    setDeleteError('');
                  }}
                >
                  {t('common.delete')}
                </button>
              )}
            </div>
          );
        })}

        <div className="profile-item-wrap">
          <button type="button" className="profile-item" onClick={onCreateNew}>
            <div className="profile-avatar">+</div>
            <div className="profile-item-name">{t('profile.new')}</div>
          </button>
        </div>
      </div>

      <div className="row-inline" style={{ marginTop: '16px' }}>
        {profiles.length > 0 && (
          <button type="button" onClick={() => setManaging((v) => !v)}>
            {managing ? t('common.done') : t('profile.manage')}
          </button>
        )}
        <button type="button" onClick={onEnterIncognito}>
          {t('incognito.enter')}
        </button>
        <button type="button" onClick={onOpenSettings}>
          {t('home.settings')}
        </button>
        <ThemeToggle
          theme={theme}
          label={`${t('settings.theme')}: ${t(theme === 'dark' ? 'settings.themeLight' : 'settings.themeDark')}`}
          onToggle={onToggleTheme}
        />
        <button
          type="button"
          className="quit-btn"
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
