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
      <div className="welcome-card">
        <div className="brand-row" style={{ justifyContent: 'center' }}>
          <img src={genettaLogo} alt="TPP Genetta" className="brand-logo" />
          <h1 className="app-title">{t('app.name')}</h1>
        </div>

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
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ fontSize: '1.45rem', margin: '0 0 0.25rem 0' }}>
                {t('welcome.step1Title')}
              </h2>
              <p className="field-hint" style={{ fontSize: '0.95rem', margin: 0 }}>
                {t('welcome.step1Subtitle')}
              </p>
            </div>

            <div className="lang-grid" style={{ margin: '0.6rem auto' }}>
              {LOCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  className={`lang-tile ${selectedLocale === opt.code ? 'selected' : ''}`}
                  onClick={() => setSelectedLocale(opt.code)}
                >
                  {opt.nativeName}
                </button>
              ))}
            </div>

            <div className="welcome-footer-brand">
              <img src={logotpp} alt="ThePuchadesProject" className="welcome-tpp-logo" />
              <span>{t('welcome.byAuthor')}</span>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="primary"
                style={{ padding: '0.7rem 2.2rem', fontSize: '1rem' }}
                onClick={() => setStep(2)}
              >
                {t('common.next')}
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ fontSize: '1.45rem', margin: '0 0 0.25rem 0' }}>
                {t('welcome.step2Title')}
              </h2>
              <p className="field-hint" style={{ fontSize: '0.9rem', margin: 0 }}>
                {t('welcome.termsIntro')}
              </p>
            </div>

            <ul className="terms-list">
              <li>{t('welcome.termsPoint1')}</li>
              <li>{t('welcome.termsPoint2')}</li>
              <li>{t('welcome.termsPoint3')}</li>
              <li>{t('welcome.termsPoint4')}</li>
            </ul>

            <label className="checkbox-row" style={{ justifyContent: 'center' }}>
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
              />
              <span>{t('welcome.acceptCheckbox')}</span>
            </label>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <button type="button" onClick={() => setStep(1)}>
                {t('common.back')}
              </button>
              <button
                type="button"
                className="primary"
                disabled={!acceptedTerms}
                onClick={() => setStep(3)}
              >
                {t('common.next')}
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ fontSize: '1.45rem', margin: 0 }}>{t('welcome.step3Title')}</h2>
            </div>

            <div className="tutorial-grid">
              <div className="tutorial-card">
                <span className="tutorial-num">1</span>
                <h3>{t('welcome.tut1Title')}</h3>
                <p>{t('welcome.tut1Body')}</p>
              </div>
              <div className="tutorial-card">
                <span className="tutorial-num">2</span>
                <h3>{t('welcome.tut2Title')}</h3>
                <p>{t('welcome.tut2Body')}</p>
              </div>
              <div className="tutorial-card">
                <span className="tutorial-num">3</span>
                <h3>{t('welcome.tut3Title')}</h3>
                <p>{t('welcome.tut3Body')}</p>
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <button type="button" onClick={() => setStep(2)}>
                {t('common.back')}
              </button>
              <button
                type="button"
                className="primary"
                style={{ padding: '0.7rem 1.8rem' }}
                onClick={() => {
                  void onComplete(selectedLocale);
                }}
              >
                {t('welcome.startProfile')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
