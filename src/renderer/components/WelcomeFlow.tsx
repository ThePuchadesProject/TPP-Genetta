import { useEffect, useMemo, useRef, useState } from 'react';
import { LOCALE_OPTIONS, isRtlLocale } from '../../shared/catalog.js';
import type { LocaleCode, TextSize, ThemeMode } from '../../shared/types.js';
import { createTranslator } from '../i18n';
import { ThemeToggle } from './ThemeToggle';
import genettaLogo from '../../../assets/brand/genetta-2048.png';
import logotpp from '../../../assets/brand/logotpp.png';
import introDemoVideo from '../../../assets/brand/intro-demo.webm';

const TEXT_SIZE_OPTIONS: Array<{ value: TextSize; key: string }> = [
  { value: 'small', key: 'settings.sizeSmall' },
  { value: 'normal', key: 'settings.sizeNormal' },
  { value: 'large', key: 'settings.sizeLarge' },
  { value: 'xlarge', key: 'settings.sizeXLarge' },
];

interface WelcomeFlowProps {
  initialLocale: LocaleCode;
  initialTextSize: TextSize;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onComplete: (locale: LocaleCode, textSize: TextSize) => Promise<void>;
}

export function WelcomeFlow({
  initialLocale,
  initialTextSize,
  theme,
  onToggleTheme,
  onComplete,
}: WelcomeFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedLocale, setSelectedLocale] = useState<LocaleCode>(initialLocale);
  const [selectedTextSize, setSelectedTextSize] = useState<TextSize>(initialTextSize);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const t = useMemo(() => createTranslator(selectedLocale), [selectedLocale]);

  useEffect(() => {
    document.documentElement.dataset.textSize = selectedTextSize;
  }, [selectedTextSize]);

  useEffect(() => {
    document.documentElement.lang = selectedLocale;
    document.documentElement.dir = isRtlLocale(selectedLocale) ? 'rtl' : 'ltr';
  }, [selectedLocale]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || step !== 1) return;
    if (videoPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [step, videoPlaying]);

  return (
    <div className="centered-screen">
      <div className={step === 1 ? 'intro-column' : 'page-column'}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div className="step-dots" aria-label={`${step} / 4`}>
            {[1, 2, 3, 4].map((n) => (
              <span
                key={n}
                className={`step-dot ${n === step ? 'active' : n < step ? 'done' : ''}`}
              />
            ))}
          </div>
          <div className="row-inline" style={{ flexWrap: 'nowrap' }}>
            {step === 1 && (
              <select
                className="intro-lang-select"
                aria-label={t('welcome.step1Subtitle')}
                value={selectedLocale}
                onChange={(e) => setSelectedLocale(e.target.value as LocaleCode)}
              >
                {LOCALE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeName}
                  </option>
                ))}
              </select>
            )}
            <ThemeToggle
              theme={theme}
              label={`${t('settings.theme')}: ${t(theme === 'dark' ? 'settings.themeLight' : 'settings.themeDark')}`}
              onToggle={onToggleTheme}
            />
          </div>
        </div>

        {step === 1 && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <img src={genettaLogo} alt="TPP Genetta" className="hero-logo" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <h1 className="hero-title">{t('welcome.step1Title')}</h1>
                <p className="muted-text">{t('welcome.tagline')}</p>
              </div>
            </div>

            <div className="intro-video-wrap">
              <video
                ref={videoRef}
                className="intro-video"
                src={introDemoVideo}
                muted
                loop
                playsInline
                autoPlay={videoPlaying}
              />
              <button
                type="button"
                className="intro-video-toggle"
                aria-label={videoPlaying ? t('welcome.videoPause') : t('welcome.videoPlay')}
                onClick={() => setVideoPlaying((p) => !p)}
              >
                {videoPlaying ? t('welcome.videoPause') : t('welcome.videoPlay')}
              </button>
            </div>

            <div className="intro-points">
              <div className="tutorial-item">
                <h3>{t('about.whatIsTitle')}</h3>
                <p>{t('about.whatIsBody')}</p>
              </div>
              <div className="tutorial-item">
                <h3>{t('about.highlightsTitle')}</h3>
                <p>{t('about.highlightsBody')}</p>
              </div>
              <div className="tutorial-item">
                <h3>{t('about.basedOnTitle')}</h3>
                <p>{t('about.basedOnBody')}</p>
              </div>
            </div>

            <div
              className="actions-row"
              style={{ justifyContent: 'space-between', alignItems: 'center' }}
            >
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
              <h1 className="hero-title">{t('welcome.step1Subtitle')}</h1>
              <p className="muted-text">{t('settings.textSize')}</p>
            </div>

            <div className="field">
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

            <div className="field">
              <span className="section-title">{t('settings.textSize')}</span>
              <div className="size-row">
                {TEXT_SIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`lang-item ${selectedTextSize === opt.value ? 'selected' : ''}`}
                    style={{ textAlign: 'center' }}
                    onClick={() => setSelectedTextSize(opt.value)}
                  >
                    {t(opt.key)}
                  </button>
                ))}
              </div>
            </div>

            <div className="actions-row" style={{ justifyContent: 'space-between' }}>
              <button type="button" onClick={() => setStep(1)}>
                ← {t('common.back')}
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => setStep(3)}
              >
                {t('common.next')} →
              </button>
            </div>
          </>
        )}

        {step === 3 && (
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
              <button type="button" onClick={() => setStep(2)}>
                ← {t('common.back')}
              </button>
              <button
                type="button"
                className="primary"
                disabled={!acceptedTerms}
                onClick={() => setStep(4)}
              >
                {t('common.next')} →
              </button>
            </div>
          </>
        )}

        {step === 4 && (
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
              <button type="button" onClick={() => setStep(3)}>
                ← {t('common.back')}
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  void onComplete(selectedLocale, selectedTextSize);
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
