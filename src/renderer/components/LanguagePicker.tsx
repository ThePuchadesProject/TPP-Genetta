import { useMemo, useState } from 'react';
import { LOCALE_OPTIONS } from '../../shared/catalog.js';
import type { LocaleCode } from '../../shared/types.js';
import { createTranslator } from '../i18n';
import genettaLogo from '../../../assets/brand/genetta-2048.png';

interface LanguagePickerProps {
  initialLocale: LocaleCode;
  onConfirm: (locale: LocaleCode) => Promise<void>;
}

export function LanguagePicker({ initialLocale, onConfirm }: LanguagePickerProps) {
  const [selected, setSelected] = useState<LocaleCode>(initialLocale);
  const t = useMemo(() => createTranslator(selected), [selected]);

  return (
    <div className="centered-screen">
      <div className="brand-row" style={{ marginBottom: '0.6rem' }}>
        <img src={genettaLogo} alt="TPP Genetta" className="brand-logo" />
        <h1 className="app-title">{t('app.name')}</h1>
      </div>
      <h2 style={{ fontSize: '1.5rem', margin: '0.3rem 0 0.25rem 0' }}>{t('welcome.title')}</h2>
      <p className="field-hint" style={{ fontSize: '0.95rem', marginBottom: '1.4rem' }}>
        {t('welcome.subtitle')}
      </p>

      <div className="lang-grid">
        {LOCALE_OPTIONS.map((opt) => (
          <button
            key={opt.code}
            type="button"
            className={`lang-tile ${selected === opt.code ? 'selected' : ''}`}
            onClick={() => setSelected(opt.code)}
          >
            {opt.nativeName}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="primary"
        style={{ marginTop: '1.6rem', padding: '0.75rem 2.2rem', fontSize: '1.05rem' }}
        onClick={() => {
          void onConfirm(selected);
        }}
      >
        {t('welcome.continue')}
      </button>
    </div>
  );
}
