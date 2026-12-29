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

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function LayersIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  );
}

function TvIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="20" height="15" rx="2" ry="2" />
      <polyline points="17 2 12 7 7 2" />
    </svg>
  );
}

function SlidersIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="21" x2="4" y2="14" />
      <line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" />
      <line x1="20" y1="12" x2="20" y2="3" />
      <line x1="1" y1="14" x2="7" y2="14" />
      <line x1="9" y1="8" x2="15" y2="8" />
      <line x1="17" y1="16" x2="23" y2="16" />
    </svg>
  );
}

export function WelcomeFlow({ initialLocale, onComplete }: WelcomeFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedLocale, setSelectedLocale] = useState<LocaleCode>(initialLocale);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const t = useMemo(() => createTranslator(selectedLocale), [selectedLocale]);

  return (
    <div className="centered-screen">
      <div className="welcome-card">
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
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <div className="hero-logo-wrap">
                <img src={genettaLogo} alt="TPP Genetta" className="hero-logo" />
              </div>
              <h1 className="hero-title">{t('welcome.step1Title')}</h1>
              <p className="hero-tagline">{t('welcome.tagline')}</p>
              <div className="feature-pills">
                <span className="feature-pill">{t('welcome.pill1')}</span>
                <span className="feature-pill">{t('welcome.pill2')}</span>
                <span className="feature-pill">{t('welcome.pill3')}</span>
                <span className="feature-pill">{t('welcome.pill4')}</span>
              </div>
            </div>

            <div style={{ textAlign: 'center', marginTop: '0.2rem' }}>
              <p className="field-hint" style={{ fontSize: '0.88rem', margin: '0 0 0.65rem 0' }}>
                {t('welcome.step1Subtitle')}
              </p>
              <div className="lang-grid" style={{ margin: '0 auto', justifyContent: 'center' }}>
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
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="welcome-footer-brand">
                <img src={logotpp} alt="ThePuchadesProject" className="welcome-tpp-logo" />
                <span>{t('welcome.byAuthor')}</span>
              </div>
              <button
                type="button"
                className="primary"
                style={{ padding: '0.7rem 2.2rem', fontSize: '1rem' }}
                onClick={() => setStep(2)}
              >
                {t('common.next')} →
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ fontSize: '1.55rem', margin: '0 0 0.25rem 0' }}>
                {t('welcome.step2Title')}
              </h2>
              <p className="field-hint" style={{ fontSize: '0.9rem', margin: 0 }}>
                {t('welcome.termsIntro')}
              </p>
            </div>

            <ul className="terms-list">
              {[
                'welcome.termsPoint1',
                'welcome.termsPoint2',
                'welcome.termsPoint3',
                'welcome.termsPoint4',
              ].map((key) => (
                <li key={key}>
                  <span className="terms-icon" aria-hidden="true">
                    <CheckIcon />
                  </span>
                  <span>{t(key)}</span>
                </li>
              ))}
            </ul>

            <label className="checkbox-row checkbox-card" style={{ justifyContent: 'center' }}>
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
              />
              <span>{t('welcome.acceptCheckbox')}</span>
            </label>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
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
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ fontSize: '1.55rem', margin: 0 }}>{t('welcome.step3Title')}</h2>
            </div>

            <div className="tutorial-grid">
              <div className="tutorial-card">
                <span className="icon-badge" aria-hidden="true">
                  <UsersIcon />
                </span>
                <h3>{t('welcome.tut1Title')}</h3>
                <p>{t('welcome.tut1Body')}</p>
              </div>
              <div className="tutorial-card">
                <span className="icon-badge" aria-hidden="true">
                  <LayersIcon />
                </span>
                <h3>{t('welcome.tut2Title')}</h3>
                <p>{t('welcome.tut2Body')}</p>
              </div>
              <div className="tutorial-card">
                <span className="icon-badge" aria-hidden="true">
                  <TvIcon />
                </span>
                <h3>{t('welcome.tut3Title')}</h3>
                <p>{t('welcome.tut3Body')}</p>
              </div>
              <div className="tutorial-card">
                <span className="icon-badge" aria-hidden="true">
                  <SlidersIcon />
                </span>
                <h3>{t('welcome.tut4Title')}</h3>
                <p>{t('welcome.tut4Body')}</p>
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <button type="button" onClick={() => setStep(2)}>
                ← {t('common.back')}
              </button>
              <button
                type="button"
                className="primary"
                style={{ padding: '0.72rem 1.9rem' }}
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
