import React, { useState } from 'react';
import type { ProfileSummary } from '../../shared/types.js';
import genettaLogo from '../../../assets/brand/genetta-2048.png';

interface ProfileSelectorProps {
  profiles: ProfileSummary[];
  t: (key: string, params?: Record<string, string | number>) => string;
  onSelect: (profileId: string, pin?: string) => Promise<{ ok: boolean; error?: string }>;
  onCreateNew: () => void;
  onOpenSettings: () => void;
}

export function ProfileSelector({
  profiles,
  t,
  onSelect,
  onCreateNew,
  onOpenSettings,
}: ProfileSelectorProps) {
  const [pinProfile, setPinProfile] = useState<ProfileSummary | null>(null);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');

  const handleTileClick = async (profile: ProfileSummary) => {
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

  return (
    <div className="centered-screen">
      <div className="brand-row" style={{ marginBottom: '0.5rem' }}>
        <img src={genettaLogo} alt="TPP Genetta" className="brand-logo" />
        <h1 className="app-title">{t('app.name')}</h1>
      </div>
      <h2 style={{ fontSize: '1.6rem', fontWeight: 700, margin: '0.5rem 0 0 0' }}>
        {t('profile.selectTitle')}
      </h2>

      <div className="profile-grid">
        {profiles.map((profile) => {
          const initial = profile.name.slice(0, 1).toUpperCase() || '?';
          return (
            <button
              key={profile.id}
              type="button"
              className="profile-tile"
              onClick={() => {
                void handleTileClick(profile);
              }}
            >
              <div className="profile-avatar">{initial}</div>
              <div className="profile-tile-name">{profile.name}</div>
              <div className="profile-meta">
                {profile.isKids && <span className="kids-badge">{t('profile.kidsBadge')}</span>}
                {profile.hasPin && <span aria-label="PIN">🔒</span>}
              </div>
            </button>
          );
        })}

        <button type="button" className="profile-tile new-tile" onClick={onCreateNew}>
          <div className="profile-avatar" style={{ background: 'transparent', border: '2px dashed #872E48' }}>
            +
          </div>
          <div className="profile-tile-name">{t('profile.new')}</div>
        </button>
      </div>

      <button type="button" onClick={onOpenSettings}>
        {t('home.settings')}
      </button>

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
    </div>
  );
}
