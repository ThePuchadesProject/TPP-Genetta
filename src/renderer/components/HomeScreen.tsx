import React, { useMemo, useState } from 'react';
import {
  REGION_CODES,
  SERVICE_CATALOG,
  localeToDefaultRegion,
} from '../../shared/catalog.js';
import type {
  ProfileSummary,
  RegionCode,
  ServiceShortcut,
  WebStatePayload,
} from '../../shared/types.js';
import genettaLogo from '../../../assets/brand/genetta-2048.png';

interface HomeScreenProps {
  profile: ProfileSummary;
  hasMultipleProfiles: boolean;
  webState: WebStatePayload;
  t: (key: string, params?: Record<string, string | number>) => string;
  onOpenService: (shortcut: ServiceShortcut) => void;
  onSwitchTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onUpdateShortcuts: (shortcuts: ServiceShortcut[]) => Promise<void>;
  onSwitchProfile: () => void;
  onOpenSettings: () => void;
}

function getMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function HomeScreen({
  profile,
  hasMultipleProfiles,
  webState,
  t,
  onOpenService,
  onSwitchTab,
  onCloseTab,
  onUpdateShortcuts,
  onSwitchProfile,
  onOpenSettings,
}: HomeScreenProps) {
  const [reordering, setReordering] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addUrl, setAddUrl] = useState('');
  const [addError, setAddError] = useState('');
  const [catalogRegion, setCatalogRegion] = useState<RegionCode>(() =>
    localeToDefaultRegion(profile.locale),
  );

  const existingIds = useMemo(
    () => new Set(profile.shortcuts.map((s) => s.id)),
    [profile.shortcuts],
  );

  const catalogOptions = useMemo(
    () =>
      SERVICE_CATALOG.filter(
        (e) =>
          !existingIds.has(e.id) &&
          !e.needsUserUrl &&
          (e.regions.includes('global') || e.regions.includes(catalogRegion)),
      ),
    [existingIds, catalogRegion],
  );

  const moveShortcut = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= profile.shortcuts.length) return;
    const next = [...profile.shortcuts];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    await onUpdateShortcuts(next);
  };

  const removeShortcut = async (index: number) => {
    const next = profile.shortcuts.filter((_, i) => i !== index);
    await onUpdateShortcuts(next);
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
    <div className="screen">
      <header className="topbar">
        <div className="brand-row">
          <img src={genettaLogo} alt="TPP Genetta" className="brand-logo" />
          <h1 className="app-title">{t('app.name')}</h1>
          <span className="profile-pill">
            {profile.name}{' '}
            {profile.isKids && <span className="kids-badge">{t('profile.kidsBadge')}</span>}
          </span>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              setAddError('');
              setAddModalOpen(true);
            }}
          >
            + {t('home.addUrl')}
          </button>
          <button
            type="button"
            onClick={() => setReordering((v) => !v)}
          >
            {reordering ? t('common.done') : t('home.reorder')}
          </button>
          <button type="button" onClick={onSwitchProfile}>
            {hasMultipleProfiles ? t('profile.switch') : t('profile.new')}
          </button>
          <button type="button" onClick={onOpenSettings}>
            {t('home.settings')}
          </button>
        </div>
      </header>

      {reordering && (
        <p className="field-hint" style={{ marginTop: '-0.6rem', marginBottom: '1rem' }}>
          {t('home.editDeleteHint')}
        </p>
      )}

      {webState.tabs.length > 0 && (
        <div className="open-tabs-bar">
          <span className="field-hint" style={{ fontWeight: 700 }}>
            {t('tabs.openTabs', { count: webState.tabs.length, max: webState.maxTabs })}
          </span>
          {webState.tabs.map((tab) => (
            <div
              key={tab.id}
              className={`tab-pill ${tab.id === webState.activeTabId ? 'active' : ''}`}
            >
              <button
                type="button"
                className="tab-pill-main"
                title={tab.url}
                onClick={() => onSwitchTab(tab.id)}
              >
                {tab.title}
              </button>
              <button
                type="button"
                className="tab-pill-close"
                title={t('tabs.closeTab')}
                onClick={() => onCloseTab(tab.id)}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {profile.shortcuts.length === 0 ? (
        <div className="empty-state">
          <p>{t('home.empty')}</p>
          <button
            type="button"
            className="primary"
            onClick={() => setAddModalOpen(true)}
          >
            {t('home.openCatalog')}
          </button>
        </div>
      ) : (
        <main className="service-grid">
          {profile.shortcuts.map((shortcut, index) => (
            <div key={shortcut.id} className="service-card-wrap">
              <button
                type="button"
                className="service-card card-focusable"
                style={
                  {
                    '--card-accent': shortcut.accentColor,
                  } as React.CSSProperties
                }
                onClick={() => {
                  if (!reordering) onOpenService(shortcut);
                }}
              >
                <span className="service-accent-bar" />
                <div className="service-card-top">
                  <span className="service-monogram">{getMonogram(shortcut.name)}</span>
                  <span className="service-open-hint">{t('home.openHint')} →</span>
                </div>
                <div>
                  <div className="service-name">{shortcut.name}</div>
                  <div className="service-category">{t(`category.${shortcut.category}`)}</div>
                </div>
              </button>

              {reordering && (
                <div className="reorder-controls">
                  <button
                    type="button"
                    disabled={index === 0}
                    title={t('home.moveLeft')}
                    onClick={() => {
                      void moveShortcut(index, -1);
                    }}
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    disabled={index === profile.shortcuts.length - 1}
                    title={t('home.moveRight')}
                    onClick={() => {
                      void moveShortcut(index, 1);
                    }}
                  >
                    ▶
                  </button>
                  <button
                    type="button"
                    className="danger"
                    title={t('common.delete')}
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
        </main>
      )}

      {addModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-panel">
            <div className="modal-header">
              <h2>{t('home.addUrlTitle')}</h2>
              <button type="button" onClick={() => setAddModalOpen(false)}>
                {t('common.close')}
              </button>
            </div>

            <form className="field" onSubmit={handleAddCustom}>
              <label>{t('onboarding.customUrlHeading')}</label>
              <div className="row-inline">
                <input
                  type="text"
                  style={{ flex: '1 1 180px' }}
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  placeholder={t('onboarding.customNamePlaceholder')}
                />
                <input
                  type="url"
                  style={{ flex: '2 1 260px' }}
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

            <div className="row-inline" style={{ justifyContent: 'space-between' }}>
              <h3 className="catalog-section-title" style={{ margin: 0 }}>
                {t('home.openCatalog')}
              </h3>
              <select
                style={{ width: 'auto' }}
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

            <div className="catalog-grid">
              {catalogOptions.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="catalog-chip"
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
        </div>
      )}
    </div>
  );
}
