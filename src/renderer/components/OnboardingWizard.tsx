import React, { useMemo, useState } from 'react';
import {
  LOCALE_OPTIONS,
  REGION_CODES,
  SERVICE_CATALOG,
  localeToDefaultRegion,
} from '../../shared/catalog.js';
import type {
  CatalogEntry,
  CreateProfileInput,
  LocaleCode,
  RegionCode,
  ServiceShortcut,
} from '../../shared/types.js';
import { createTranslator } from '../i18n';

interface OnboardingWizardProps {
  initialLocale: LocaleCode;
  canCancel: boolean;
  onCancel: () => void;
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

export function OnboardingWizard({
  initialLocale,
  canCancel,
  onCancel,
  onComplete,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [locale, setLocale] = useState<LocaleCode>(initialLocale);
  const [pin, setPin] = useState('');
  const [isKids, setIsKids] = useState(false);
  const [error, setError] = useState('');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(['youtube', 'netflix']));
  const [serverUrls, setServerUrls] = useState<Record<string, string>>({});
  const [showOtherRegions, setShowOtherRegions] = useState(false);
  const [extraRegion, setExtraRegion] = useState<RegionCode>('en');
  const [customShortcuts, setCustomShortcuts] = useState<ServiceShortcut[]>([]);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customError, setCustomError] = useState('');

  const t = useMemo(() => createTranslator(locale), [locale]);
  const defaultRegion = localeToDefaultRegion(locale);

  const recommendedEntries = useMemo(() => {
    const list = SERVICE_CATALOG.filter(
      (entry) => entry.regions.includes('global') || entry.regions.includes(defaultRegion),
    );
    return [...list].sort((a, b) => {
      const aHi = a.highlightLocales?.includes(locale) ? 0 : 1;
      const bHi = b.highlightLocales?.includes(locale) ? 0 : 1;
      if (aHi !== bHi) return aHi - bHi;
      const aGlobal = a.regions.includes('global') ? 0 : 1;
      const bGlobal = b.regions.includes('global') ? 0 : 1;
      return aGlobal - bGlobal;
    });
  }, [defaultRegion, locale]);

  const otherRegionEntries = useMemo(() => {
    if (!showOtherRegions) return [];
    const seen = new Set(recommendedEntries.map((e) => e.id));
    return SERVICE_CATALOG.filter(
      (e) =>
        !seen.has(e.id) &&
        (extraRegion === 'global' ? true : e.regions.includes(extraRegion)),
    );
  }, [showOtherRegions, extraRegion, recommendedEntries]);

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
          <h1 className="app-title">{t('onboarding.title')}</h1>
          <div className="field-hint">
            {step === 1 ? t('onboarding.step1') : t('onboarding.step2')}
          </div>
        </div>
        {canCancel && (
          <button type="button" onClick={onCancel}>
            {t('common.cancel')}
          </button>
        )}
      </div>

      {step === 1 ? (
        <form className="modal-panel" style={{ maxWidth: '640px', margin: '1rem auto' }} onSubmit={handleStep1Next}>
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

          <div className="modal-footer">
            <button type="submit" className="primary">
              {t('common.next')}
            </button>
          </div>
        </form>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingBottom: '2rem' }}>
          <div className="row-inline" style={{ justifyContent: 'space-between' }}>
            <span className="profile-pill">
              {t('onboarding.selectedCount', { count: totalSelected })}
            </span>
            <div className="row-inline">
              <button
                type="button"
                onClick={() => setShowOtherRegions((v) => !v)}
              >
                {showOtherRegions
                  ? t('onboarding.hideOtherRegions')
                  : t('onboarding.showAllRegions')}
              </button>
              <button type="button" onClick={() => setStep(1)}>
                {t('common.back')}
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

          <h3 className="catalog-section-title">{t('onboarding.recommendedHeading')}</h3>
          <div className="catalog-grid">
            {recommendedEntries.map((entry) => {
              const selected = selectedIds.has(entry.id);
              return (
                <button
                  key={entry.id}
                  type="button"
                  className={`catalog-chip ${selected ? 'selected' : ''}`}
                  onClick={() => toggleCatalogEntry(entry)}
                >
                  <strong style={{ fontSize: '1rem' }}>{entry.name}</strong>
                  <span className="service-category">{t(`category.${entry.category}`)}</span>
                </button>
              );
            })}
          </div>

          {showOtherRegions && (
            <div>
              <div className="row-inline" style={{ marginTop: '0.6rem', marginBottom: '0.5rem' }}>
                <label htmlFor="region-select">{t('onboarding.regionFilterLabel')}</label>
                <select
                  id="region-select"
                  style={{ width: 'auto' }}
                  value={extraRegion}
                  onChange={(e) => setExtraRegion(e.target.value as RegionCode)}
                >
                  {REGION_CODES.filter((r) => r !== defaultRegion).map((r) => (
                    <option key={r} value={r}>
                      {t(`region.${r}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="catalog-grid">
                {otherRegionEntries.map((entry) => {
                  const selected = selectedIds.has(entry.id);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      className={`catalog-chip ${selected ? 'selected' : ''}`}
                      onClick={() => toggleCatalogEntry(entry)}
                    >
                      <strong style={{ fontSize: '1rem' }}>{entry.name}</strong>
                      <span className="service-category">{t(`category.${entry.category}`)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selectedServerEntries.length > 0 && (
            <div className="modal-panel" style={{ maxWidth: '100%' }}>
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
            </div>
          )}

          <div className="modal-panel" style={{ maxWidth: '100%' }}>
            <h3 className="catalog-section-title" style={{ marginTop: 0 }}>
              {t('onboarding.customUrlHeading')}
            </h3>
            <div className="row-inline">
              <input
                type="text"
                style={{ flex: '1 1 200px' }}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={t('onboarding.customNamePlaceholder')}
              />
              <input
                type="url"
                style={{ flex: '2 1 280px' }}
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
                  <span key={cs.id} className="profile-pill">
                    {cs.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
