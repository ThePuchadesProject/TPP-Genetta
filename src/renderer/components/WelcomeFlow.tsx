import { useMemo, useState } from 'react';
import { LOCALE_OPTIONS } from '../../shared/catalog.js';
import type { LocaleCode } from '../../shared/types.js';
import { createTranslator } from '../i18n';
import genettaLogo from '../../../assets/brand/genetta-2048.png';
import logotpp from '../../../assets/brand/logotpp.png';

interface WelcomeFlowProps {
  initialLocale: LocaleCode;
  onComplete: (locale: LocaleCode) => Promise<void>;
}

export function WelcomeFlow({ initialLocale, onComplete }: WelcomeFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedLocale, setSelectedLocale] = useState<LocaleCode>(initialLocale);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const t = useMemo(() => createTranslator(selectedLocale), [selectedLocale]);

  return (
    <div className="centered-screen">
      <div className="page-column">
        <div className="step-dots" aria-label={`${step} / 3`}>
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`step-dot ${n === step ? 'active' : n < step ? 'done' : ''}`}
            />
          ))}
        </div>

        {step === 1 && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <img src={genettaLogo} alt="TPP Genetta" className="hero-logo" />
              <h1 className="hero-title">{t('welcome.step1Title')}</h1>
              <p className="muted-text">{t('welcome.tagline')}</p>
            </div>

            <div className="field">
              <span className="section-title">{t('welcome.step1Subtitle')}</span>
              <div className="lang-grid">
                {LOCALE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    className={`lang-item ${selectedLocale === opt.code ? 'selected' : ''}`}
                    onClick={() => setSelectedLocale(opt.code)}
                  >
                    {opt.nativeName}
                  </button>
                ))}
              </div>
            </div>

            <div className="actions-row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="welcome-footer-brand">
                <img src={logotpp} alt="ThePuchadesProject" className="welcome-tpp-logo" />
                <span>{t('welcome.byAuthor')}</span>
              </div>
              <button
                type="button"
                className="primary"
                onClick={() => setStep(2)}
              >
                {t('common.next')} →
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h1 className="hero-title">{t('welcome.step2Title')}</h1>
              <p className="muted-text">{t('welcome.termsIntro')}</p>
            </div>

            <ul className="terms-list">
              {[
                'welcome.termsPoint1',
                'welcome.termsPoint2',
                'welcome.termsPoint3',
                'welcome.termsPoint4',
              ].map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
              />
              <span>{t('welcome.acceptCheckbox')}</span>
            </label>

            <div className="actions-row" style={{ justifyContent: 'space-between' }}>
              <button type="button" onClick={() => setStep(1)}>
                ← {t('common.back')}
              </button>
              <button
                type="button"
                className="primary"
                disabled={!acceptedTerms}
                onClick={() => setStep(3)}
              >
                {t('common.next')} →
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="hero-title">{t('welcome.step3Title')}</h1>

            <div className="tutorial-list">
              <div className="tutorial-item">
                <h3>{t('welcome.tut1Title')}</h3>
                <p>{t('welcome.tut1Body')}</p>
              </div>
              <div className="tutorial-item">
                <h3>{t('welcome.tut2Title')}</h3>
                <p>{t('welcome.tut2Body')}</p>
              </div>
              <div className="tutorial-item">
                <h3>{t('welcome.tut3Title')}</h3>
                <p>{t('welcome.tut3Body')}</p>
              </div>
              <div className="tutorial-item">
                <h3>{t('welcome.tut4Title')}</h3>
                <p>{t('welcome.tut4Body')}</p>
              </div>
            </div>

            <div className="actions-row" style={{ justifyContent: 'space-between' }}>
              <button type="button" onClick={() => setStep(2)}>
                ← {t('common.back')}
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  void onComplete(selectedLocale);
                }}
              >
                {t('welcome.startProfile')} →
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
