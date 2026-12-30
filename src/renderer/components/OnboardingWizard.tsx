import React, { useMemo, useState } from 'react';
import {
  LOCALE_OPTIONS,
  REGION_CODES,
  SERVICE_CATALOG,
  localeToDefaultRegion,
} from '../../shared/catalog.js';
import {
  PROFILE_AVATAR_COLORS,
  PROFILE_AVATAR_ICONS,
  type CatalogEntry,
  type CreateProfileInput,
  type LocaleCode,
  type ProfileAvatarIcon,
  type RegionCode,
  type ServiceShortcut,
  type ThemeMode,
} from '../../shared/types.js';
import { createTranslator } from '../i18n';
import { ThemeToggle } from './ThemeToggle';
import { ProfileAvatar } from './ProfileAvatar';

interface OnboardingWizardProps {
  initialLocale: LocaleCode;
  theme: ThemeMode;
  onToggleTheme: () => void;
  canCancel: boolean;
  onCancel: () => void;
  onImportBackup: () => Promise<void>;
  onComplete: (input: CreateProfileInput) => Promise<void>;
}

function makeCustomShortcut(name: string, url: string): ServiceShortcut {
  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim(),
    url: url.trim(),
    category: 'custom',
    accentColor: '#E14C79',
    isCustom: true,
  };
}

function normalizeSearch(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function OnboardingWizard({
  initialLocale,
  theme,
  onToggleTheme,
  canCancel,
  onCancel,
  onImportBackup,
  onComplete,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [locale, setLocale] = useState<LocaleCode>(initialLocale);
  const [pin, setPin] = useState('');
  const [isKids, setIsKids] = useState(false);
  const [avatarColor, setAvatarColor] = useState<string>(PROFILE_AVATAR_COLORS[0]);
  const [avatarIcon, setAvatarIcon] = useState<ProfileAvatarIcon>('initials');
  const [avatarImageDataUrl, setAvatarImageDataUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(['youtube', 'netflix']));
  const [serverUrls, setServerUrls] = useState<Record<string, string>>({});
  const [showOtherRegions, setShowOtherRegions] = useState(false);
  const [extraRegion, setExtraRegion] = useState<RegionCode>('en-US');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [customShortcuts, setCustomShortcuts] = useState<ServiceShortcut[]>([]);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customError, setCustomError] = useState('');

  const t = useMemo(() => createTranslator(locale), [locale]);
  const defaultRegion = localeToDefaultRegion(locale);

  const globalEntries = useMemo(
    () => SERVICE_CATALOG.filter((entry) => entry.regions.includes('global')),
    [],
  );

  const regionalEntries = useMemo(
    () =>
      SERVICE_CATALOG.filter(
        (entry) =>
          !entry.regions.includes('global') && entry.regions.includes(defaultRegion),
      ).sort((a, b) => {
        const aHi = a.highlightLocales?.includes(locale) ? 0 : 1;
        const bHi = b.highlightLocales?.includes(locale) ? 0 : 1;
        return aHi - bHi;
      }),
    [defaultRegion, locale],
  );

  const availableOtherRegions = useMemo(
    () => REGION_CODES.filter((r) => r !== 'global' && r !== defaultRegion),
    [defaultRegion],
  );

  const effectiveExtraRegion = availableOtherRegions.includes(extraRegion)
    ? extraRegion
    : availableOtherRegions[0] ?? 'en-US';

  const otherRegionEntries = useMemo(() => {
    if (!showOtherRegions) return [];
    const seen = new Set(regionalEntries.map((e) => e.id));
    return SERVICE_CATALOG.filter(
      (e) =>
        !e.regions.includes('global') &&
        !seen.has(e.id) &&
        e.regions.includes(effectiveExtraRegion),
    );
  }, [showOtherRegions, effectiveExtraRegion, regionalEntries]);

  const normalizedQuery = normalizeSearch(catalogQuery.trim());
  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    return SERVICE_CATALOG.filter((e) => {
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
  }, [normalizedQuery, t]);

  const toggleCatalogEntry = (entry: CatalogEntry) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(entry.id)) {
        next.delete(entry.id);
      } else {
        next.add(entry.id);
      }
      return next;
    });
  };

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t('onboarding.nameRequired'));
      return;
    }
    setError('');
    setStep(2);
  };

  const handleAddCustom = () => {
    const cName = customName.trim();
    const cUrl = customUrl.trim();
    if (!cName || !cUrl) {
      setCustomError(t('common.errorInvalidUrl'));
      return;
    }
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cUrl) ? cUrl : `https://${cUrl}`;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        setCustomError(t('common.errorProtocol'));
        return;
      }
      setCustomShortcuts((prev) => [...prev, makeCustomShortcut(cName, parsed.toString())]);
      setCustomName('');
      setCustomUrl('');
      setCustomError('');
    } catch {
      setCustomError(t('common.errorInvalidUrl'));
    }
  };

  const handleCreate = async () => {
    const shortcuts: ServiceShortcut[] = [];
    for (const entry of SERVICE_CATALOG) {
      if (!selectedIds.has(entry.id)) continue;
      let targetUrl = entry.url;
      if (entry.needsUserUrl) {
        const userUrl = (serverUrls[entry.id] ?? '').trim();
        if (!userUrl) continue;
        targetUrl = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(userUrl)
          ? userUrl
          : `https://${userUrl}`;
      }
      shortcuts.push({
        id: entry.id,
        name: entry.name,
        url: targetUrl,
        category: entry.category,
        accentColor: entry.accentColor,
      });
    }
    shortcuts.push(...customShortcuts);

    await onComplete({
      name: name.trim(),
      locale,
      isKids,
      pin: pin.trim() || undefined,
      avatarColor,
      avatarIcon,
      ...(avatarImageDataUrl ? { avatarImageDataUrl } : {}),
      shortcuts,
    });
  };

  const selectedServerEntries = SERVICE_CATALOG.filter(
    (e) => e.needsUserUrl && selectedIds.has(e.id),
  );
  const totalSelected = selectedIds.size + customShortcuts.length;

  return (
    <div className="wizard-shell">
      <div className="modal-header">
        <div>
          <h1 className="hero-title">{t('onboarding.title')}</h1>
          <div className="field-hint">
            {step === 1 ? t('onboarding.step1') : t('onboarding.step2')}
          </div>
        </div>
        <div className="row-inline">
          <ThemeToggle
            theme={theme}
            label={`${t('settings.theme')}: ${t(theme === 'dark' ? 'settings.themeLight' : 'settings.themeDark')}`}
            onToggle={onToggleTheme}
          />
          {canCancel && (
            <button type="button" onClick={onCancel}>
              {t('common.cancel')}
            </button>
          )}
        </div>
      </div>

      {step === 1 ? (
        <form
          className="page-column"
          style={{ margin: '16px auto' }}
          onSubmit={handleStep1Next}
        >
          <div className="import-backup-row">
            <span className="field-hint">{t('onboarding.importBackupHint')}</span>
            <button
              type="button"
              onClick={() => {
                void onImportBackup();
              }}
            >
              {t('backup.import')}
            </button>
          </div>

          <div className="field">
            <label htmlFor="prof-name">{t('onboarding.nameLabel')}</label>
            <input
              id="prof-name"
              type="text"
              autoFocus
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('onboarding.namePlaceholder')}
            />
          </div>

          <div className="field">
            <label>{t('onboarding.avatarLabel')}</label>
            <div className="avatar-picker-block">
              <ProfileAvatar
                name={name || 'G'}
                color={avatarColor}
                icon={avatarIcon}
                imageDataUrl={avatarImageDataUrl}
                size="md"
              />
              <div className="avatar-picker-controls">
                <div className="avatar-picker-row">
                  {PROFILE_AVATAR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className={`avatar-color-swatch ${avatarColor === hex ? 'active' : ''}`}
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
                        setAvatarImageDataUrl(undefined);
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
                      void window.genetta.pickProfileAvatarImage().then((res) => {
                        if (res.canceled) return;
                        if (res.ok && res.dataUrl) {
                          setError('');
                          setAvatarImageDataUrl(res.dataUrl);
                        } else {
                          setError(t('profile.photoError'));
                        }
                      });
                    }}
                  >
                    {t('profile.uploadPhoto')}
                  </button>
                  {avatarImageDataUrl && (
                    <button
                      type="button"
                      onClick={() => setAvatarImageDataUrl(undefined)}
                    >
                      {t('profile.removePhoto')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="field">
            <label htmlFor="prof-locale">{t('onboarding.languageLabel')}</label>
            <select
              id="prof-locale"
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
            <label htmlFor="prof-pin">{t('onboarding.pinLabel')}</label>
            <input
              id="prof-pin"
              type="password"
              inputMode="numeric"
              maxLength={12}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder={t('profile.pinPlaceholder')}
            />
            <span className="field-hint">{t('onboarding.pinHint')}</span>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={isKids}
              onChange={(e) => setIsKids(e.target.checked)}
            />
            <span>{t('onboarding.kidsLabel')}</span>
          </label>

          {error && <p className="error-text">{error}</p>}

          <div className="actions-row">
            <button type="submit" className="primary">
              {t('common.next')} →
            </button>
          </div>
        </form>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '32px' }}>
          <div className="row-inline" style={{ justifyContent: 'space-between' }}>
            <span className="profile-label">
              {t('onboarding.selectedCount', { count: totalSelected })}
            </span>
            <div className="row-inline">
              <button type="button" onClick={() => setShowOtherRegions((v) => !v)}>
                {showOtherRegions
                  ? t('onboarding.hideOtherRegions')
                  : t('onboarding.showAllRegions')}
              </button>
              <button type="button" onClick={() => setStep(1)}>
                ← {t('common.back')}
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  void handleCreate();
                }}
              >
                {t('onboarding.create')}
              </button>
            </div>
          </div>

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

          {normalizedQuery ? (
            <div className="field">
              {searchResults.length === 0 ? (
                <p className="field-hint" style={{ margin: 0 }}>
                  {t('catalog.noResults')}
                </p>
              ) : (
                <div className="catalog-list">
                  {searchResults.map((entry) => {
                    const selected = selectedIds.has(entry.id);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        className={`catalog-item ${selected ? 'selected' : ''}`}
                        onClick={() => toggleCatalogEntry(entry)}
                      >
                        <strong>{entry.name}</strong>
                        <span className="service-category">
                          {t(`category.${entry.category}`)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="field">
                <h3 className="catalog-section-title">{t('region.global')}</h3>
                <div className="catalog-list">
                  {globalEntries.map((entry) => {
                    const selected = selectedIds.has(entry.id);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        className={`catalog-item ${selected ? 'selected' : ''}`}
                        onClick={() => toggleCatalogEntry(entry)}
                      >
                        <strong>{entry.name}</strong>
                        <span className="service-category">{t(`category.${entry.category}`)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="section-block">
                <h3 className="catalog-section-title">{t(`region.${defaultRegion}`)}</h3>
                <div className="catalog-list">
                  {regionalEntries.map((entry) => {
                    const selected = selectedIds.has(entry.id);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        className={`catalog-item ${selected ? 'selected' : ''}`}
                        onClick={() => toggleCatalogEntry(entry)}
                      >
                        <strong>{entry.name}</strong>
                        <span className="service-category">{t(`category.${entry.category}`)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {showOtherRegions && (
                <div className="section-block">
                  <div className="row-inline">
                    <label htmlFor="region-select">{t('onboarding.regionFilterLabel')}</label>
                    <select
                      id="region-select"
                      style={{ width: 'auto' }}
                      value={effectiveExtraRegion}
                      onChange={(e) => setExtraRegion(e.target.value as RegionCode)}
                    >
                      {availableOtherRegions.map((r) => (
                        <option key={r} value={r}>
                          {t(`region.${r}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="catalog-list">
                    {otherRegionEntries.map((entry) => {
                      const selected = selectedIds.has(entry.id);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          className={`catalog-item ${selected ? 'selected' : ''}`}
                          onClick={() => toggleCatalogEntry(entry)}
                        >
                          <strong>{entry.name}</strong>
                          <span className="service-category">{t(`category.${entry.category}`)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {selectedServerEntries.length > 0 && (
            <section className="section-block">
              {selectedServerEntries.map((entry) => (
                <div key={entry.id} className="field">
                  <label htmlFor={`srv-${entry.id}`}>
                    {t('onboarding.serverUrlPrompt', { name: entry.name })}
                  </label>
                  <input
                    id={`srv-${entry.id}`}
                    type="url"
                    value={serverUrls[entry.id] ?? ''}
                    onChange={(e) =>
                      setServerUrls((prev) => ({ ...prev, [entry.id]: e.target.value }))
                    }
                    placeholder="https://media.local:8096"
                  />
                </div>
              ))}
            </section>
          )}

          <section className="section-block">
            <h3 className="catalog-section-title">{t('onboarding.customUrlHeading')}</h3>
            <div className="row-inline">
              <input
                type="text"
                style={{ flex: '1 1 180px' }}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={t('onboarding.customNamePlaceholder')}
              />
              <input
                type="url"
                style={{ flex: '2 1 260px' }}
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder={t('onboarding.customUrlPlaceholder')}
              />
              <button type="button" onClick={handleAddCustom}>
                {t('common.add')}
              </button>
            </div>
            {customError && <p className="error-text">{customError}</p>}
            {customShortcuts.length > 0 && (
              <div className="row-inline">
                {customShortcuts.map((cs) => (
                  <span key={cs.id} className="profile-label">
                    {cs.name}
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
