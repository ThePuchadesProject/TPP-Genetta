import React, { useState } from 'react';
import { LOCALE_OPTIONS } from '../../shared/catalog.js';
import {
  PROFILE_AVATAR_COLORS,
  PROFILE_AVATAR_ICONS,
  type LocaleCode,
  type ProfileAvatarIcon,
  type ProfileStartupAction,
  type ProfileSummary,
  type UpdateProfileInput,
} from '../../shared/types.js';
import ProfileAvatar from './ProfileAvatar';

type ProfileEditModalProps = {
  profile: ProfileSummary;
  isUnlockedActive: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
  onSave: (
    profileId: string,
    input: UpdateProfileInput,
  ) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

function startupActionToValue(action: ProfileStartupAction): string {
  if (action.type === 'livetv') return 'livetv';
  if (action.type === 'preset') return `preset:${action.presetId}`;
  return 'home';
}

function valueToStartupAction(val: string): ProfileStartupAction {
  if (val === 'livetv') return { type: 'livetv' };
  if (val.startsWith('preset:')) return { type: 'preset', presetId: val.slice(7) };
  return { type: 'home' };
}

export default function ProfileEditModal({
  profile,
  isUnlockedActive,
  t,
  onSave,
  onClose,
}: ProfileEditModalProps) {
  const [name, setName] = useState(profile.name);
  const [locale, setLocale] = useState<LocaleCode>(profile.locale);
  const [avatarColor, setAvatarColor] = useState(profile.avatarColor);
  const [avatarIcon, setAvatarIcon] = useState<ProfileAvatarIcon>(profile.avatarIcon);
  const [avatarImageDataUrl, setAvatarImageDataUrl] = useState<string | null | undefined>(
    profile.avatarImageDataUrl,
  );
  const [isKids, setIsKids] = useState(profile.isKids);
  const [extraDomainsText, setExtraDomainsText] = useState(
    (profile.extraAllowedDomains ?? []).join(', '),
  );
  const [startupVal, setStartupVal] = useState(
    startupActionToValue(profile.startupAction ?? { type: 'home' }),
  );
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [removePin, setRemovePin] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handlePickPhoto = async () => {
    const res = await window.genetta.pickProfileAvatarImage();
    if (res.canceled) return;
    if (!res.ok || !res.dataUrl) {
      setError(t('profile.photoError'));
      return;
    }
    setError('');
    setAvatarImageDataUrl(res.dataUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t('onboarding.nameRequired'));
      return;
    }

    const input: UpdateProfileInput = {
      name: trimmedName,
      locale,
      avatarColor,
      avatarIcon,
      isKids,
      extraAllowedDomains: extraDomainsText
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      startupAction: isKids ? { type: 'home' } : valueToStartupAction(startupVal),
    };

    if (avatarImageDataUrl === null) {
      input.avatarImageDataUrl = null;
    } else if (
      typeof avatarImageDataUrl === 'string' &&
      avatarImageDataUrl !== profile.avatarImageDataUrl
    ) {
      input.avatarImageDataUrl = avatarImageDataUrl;
    }

    const cleanNewPin = newPin.trim();
    const touchingPin = removePin || cleanNewPin.length > 0;
    if (profile.hasPin && (!isUnlockedActive || touchingPin)) {
      input.currentPin = currentPin.trim();
    }

    if (removePin && profile.hasPin) {
      input.newPin = null;
    } else if (cleanNewPin.length > 0) {
      if (cleanNewPin.length < 4 || cleanNewPin.length > 12) {
        setError(t('profile.pinLengthError'));
        return;
      }
      input.newPin = cleanNewPin;
    }

    setError('');
    setSaving(true);
    try {
      const res = await onSave(profile.id, input);
      if (!res.ok) {
        if (res.error === 'wrong-pin') setError(t('profile.pinWrong'));
        else if (res.error === 'name-required') setError(t('onboarding.nameRequired'));
        else if (res.error === 'pin-length') setError(t('profile.pinLengthError'));
        else setError(t('common.errorInvalidUrl'));
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const needsCurrentPin =
    profile.hasPin && (!isUnlockedActive || removePin || newPin.trim().length > 0);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('profile.editTitle')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="modal-panel profile-edit-modal" onSubmit={handleSubmit}>
        <div className="modal-header">
          <h2>{t('profile.editTitle')}</h2>
          <button type="button" onClick={onClose}>
            {t('common.cancel')}
          </button>
        </div>

        <div className="field">
          <label htmlFor="edit-prof-name">{t('onboarding.nameLabel')}</label>
          <input
            id="edit-prof-name"
            type="text"
            autoFocus
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('onboarding.namePlaceholder')}
          />
        </div>

        <div className="field">
          <label htmlFor="edit-prof-locale">{t('onboarding.languageLabel')}</label>
          <select
            id="edit-prof-locale"
            value={locale}
            onChange={(e) => setLocale(e.target.value as LocaleCode)}
          >
            {LOCALE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeName}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>{t('onboarding.avatarLabel')}</label>
          <div className="avatar-picker-block">
            <ProfileAvatar
              name={name || 'G'}
              color={avatarColor}
              icon={avatarIcon}
              imageDataUrl={avatarImageDataUrl ?? undefined}
              size="md"
            />
            <div className="avatar-picker-controls">
              <div className="avatar-picker-row">
                {PROFILE_AVATAR_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className={`avatar-color-swatch ${avatarColor.toUpperCase() === hex ? 'active' : ''}`}
                    style={{ backgroundColor: hex }}
                    aria-label={hex}
                    onClick={() => setAvatarColor(hex)}
                  />
                ))}
              </div>
              <div className="avatar-picker-row">
                {PROFILE_AVATAR_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    className={`avatar-icon-btn ${!avatarImageDataUrl && avatarIcon === ic ? 'active' : ''}`}
                    aria-label={ic}
                    onClick={() => {
                      setAvatarImageDataUrl(null);
                      setAvatarIcon(ic);
                    }}
                  >
                    <ProfileAvatar
                      name={name || 'A'}
                      color={avatarColor}
                      icon={ic}
                      size="sm"
                    />
                  </button>
                ))}
              </div>
              <div className="row-inline">
                <button
                  type="button"
                  onClick={() => {
                    void handlePickPhoto();
                  }}
                >
                  {t('profile.uploadPhoto')}
                </button>
                {avatarImageDataUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarImageDataUrl(null)}
                  >
                    {t('profile.removePhoto')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {!isKids && (
          <div className="field">
            <label htmlFor="edit-prof-startup">{t('profile.startupActionLabel')}</label>
            <select
              id="edit-prof-startup"
              value={startupVal}
              onChange={(e) => setStartupVal(e.target.value)}
            >
              <option value="home">{t('profile.startupHome')}</option>
              <option value="livetv">{t('profile.startupLiveTv')}</option>
              {profile.multiViewPresets.map((preset) => (
                <option key={preset.id} value={`preset:${preset.id}`}>
                  {t('profile.startupScene', { name: preset.name })}
                </option>
              ))}
            </select>
          </div>
        )}

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={isKids}
            onChange={(e) => setIsKids(e.target.checked)}
          />
          <span>{t('onboarding.kidsLabel')}</span>
        </label>

        {isKids && (
          <div className="field">
            <label htmlFor="edit-prof-domains">{t('profile.extraDomainsLabel')}</label>
            <input
              id="edit-prof-domains"
              type="text"
              value={extraDomainsText}
              onChange={(e) => setExtraDomainsText(e.target.value)}
              placeholder="wikipedia.org, youtube-nocookie.com"
            />
            <span className="field-hint">{t('profile.extraDomainsHint')}</span>
          </div>
        )}

        <div className="setting-section" style={{ borderTop: '1px solid var(--hairline)', paddingTop: '12px' }}>
          {profile.hasPin && (
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={removePin}
                onChange={(e) => {
                  setRemovePin(e.target.checked);
                  if (e.target.checked) setNewPin('');
                }}
              />
              <span>{t('profile.removePin')}</span>
            </label>
          )}

          {needsCurrentPin && (
            <div className="field">
              <label htmlFor="edit-prof-cur-pin">{t('profile.currentPinLabel')}</label>
              <input
                id="edit-prof-cur-pin"
                type="password"
                inputMode="numeric"
                maxLength={12}
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                placeholder={t('profile.pinPlaceholder')}
              />
            </div>
          )}

          {!removePin && (
            <div className="field">
              <label htmlFor="edit-prof-new-pin">
                {profile.hasPin ? t('profile.newPinLabel') : t('onboarding.pinLabel')}
              </label>
              <input
                id="edit-prof-new-pin"
                type="password"
                inputMode="numeric"
                maxLength={12}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder={t('profile.pinPlaceholder')}
              />
              <span className="field-hint">
                {profile.hasPin ? t('profile.newPinHint') : t('onboarding.pinHint')}
              </span>
            </div>
          )}
        </div>

        {error && <p className="error-text">{error}</p>}

        <div className="modal-footer">
          <button type="button" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="primary" disabled={saving}>
            {t('common.save')}
          </button>
        </div>
      </form>
    </div>
  );
}
