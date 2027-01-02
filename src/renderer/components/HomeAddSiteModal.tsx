import type { FormEvent } from 'react';
import { REGION_CODES } from '../../shared/catalog';
import type { CatalogEntry, RegionCode } from '../../shared/types.js';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type HomeAddSiteModalProps = {
  t: TranslateFn;
  addName: string;
  addUrl: string;
  addError: string | null;
  catalogQuery: string;
  normalizedQuery: string;
  searchResults: CatalogEntry[];
  globalCatalogOptions: CatalogEntry[];
  regionalCatalogOptions: CatalogEntry[];
  catalogRegion: RegionCode;
  onClose: () => void;
  onChangeAddName: (value: string) => void;
  onChangeAddUrl: (value: string) => void;
  onSubmitCustom: (e: FormEvent) => void;
  onChangeCatalogQuery: (value: string) => void;
  onChangeCatalogRegion: (region: RegionCode) => void;
  onQuickCatalogAdd: (entry: CatalogEntry) => void;
};

export default function HomeAddSiteModal({
  t,
  addName,
  addUrl,
  addError,
  catalogQuery,
  normalizedQuery,
  searchResults,
  globalCatalogOptions,
  regionalCatalogOptions,
  catalogRegion,
  onClose,
  onChangeAddName,
  onChangeAddUrl,
  onSubmitCustom,
  onChangeCatalogQuery,
  onChangeCatalogRegion,
  onQuickCatalogAdd,
}: HomeAddSiteModalProps) {
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel home-add-site-modal">
        <div className="modal-header">
          <h2>{t('home.addUrlTitle')}</h2>
          <button type="button" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>

        <form className="field" onSubmit={onSubmitCustom}>
          <label>{t('onboarding.customUrlHeading')}</label>
          <div className="row-inline">
            <input
              type="text"
              style={{ flex: '1 1 160px' }}
              value={addName}
              onChange={(e) => onChangeAddName(e.target.value)}
              placeholder={t('onboarding.customNamePlaceholder')}
            />
            <input
              type="url"
              style={{ flex: '2 1 240px' }}
              value={addUrl}
              onChange={(e) => onChangeAddUrl(e.target.value)}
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
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="7" />
                <line x1="20" y1="20" x2="16.2" y2="16.2" />
              </svg>
            </span>
            <input
              type="search"
              value={catalogQuery}
              onChange={(e) => onChangeCatalogQuery(e.target.value)}
              placeholder={t('catalog.searchPlaceholder')}
              aria-label={t('catalog.searchPlaceholder')}
            />
            {catalogQuery && (
              <button
                type="button"
                className="search-clear"
                aria-label={t('common.close')}
                onClick={() => onChangeCatalogQuery('')}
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
                    onClick={() => onQuickCatalogAdd(entry)}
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
                      onClick={() => onQuickCatalogAdd(entry)}
                    >
                      <strong>{entry.name}</strong>
                      <span className="service-category">
                        {t(`category.${entry.category}`)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="section-block">
              <div className="row-inline" style={{ justifyContent: 'space-between' }}>
                <h3 className="catalog-section-title">
                  {t(`region.${catalogRegion}`)}
                </h3>
                <select
                  style={{ width: 'auto' }}
                  aria-label={t('onboarding.regionFilterLabel')}
                  value={catalogRegion}
                  onChange={(e) => onChangeCatalogRegion(e.target.value as RegionCode)}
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
                      onClick={() => onQuickCatalogAdd(entry)}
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
          </>
        )}
      </div>
    </div>
  );
}
