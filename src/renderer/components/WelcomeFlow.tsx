import { useEffect, useMemo, useRef, useState } from 'react';
import { LOCALE_OPTIONS, isRtlLocale } from '../../shared/catalog.js';
import type { LocaleCode, TextSize, ThemeMode } from '../../shared/types.js';
import { createTranslator } from '../i18n';
import ThemeToggle from './ThemeToggle';
import genettaLogo from '@/assets/brand/genetta-2048.png';
import logotpp from '@/assets/brand/logotpp.png';
import demoHomeVideo from '@/assets/brand/demo-home.webm';
import demoMultiViewVideo from '@/assets/brand/demo-multiview.webm';
import demoFiltersVideo from '@/assets/brand/demo-filters.webm';
import demoPlayersVideo from '@/assets/brand/demo-players.webm';

type ClipId = 'home' | 'multiview' | 'filters' | 'players';

const DEMO_CLIPS: ReadonlyArray<{
  id: ClipId;
  labelKey: string;
  descKey: string;
  src: string;
}> = [
  { id: 'home', labelKey: 'welcome.clipHome', descKey: 'welcome.clipHomeDesc', src: demoHomeVideo },
  {
    id: 'multiview',
    labelKey: 'welcome.clipMultiView',
    descKey: 'welcome.clipMultiViewDesc',
    src: demoMultiViewVideo,
  },
  {
    id: 'filters',
    labelKey: 'welcome.clipFilters',
    descKey: 'welcome.clipFiltersDesc',
    src: demoFiltersVideo,
  },
  {
    id: 'players',
    labelKey: 'welcome.clipPlayers',
    descKey: 'welcome.clipPlayersDesc',
    src: demoPlayersVideo,
  },
];

const TEXT_SIZE_OPTIONS: Array<{ value: TextSize; key: string }> = [
  { value: 'small', key: 'settings.sizeSmall' },
  { value: 'normal', key: 'settings.sizeNormal' },
  { value: 'large', key: 'settings.sizeLarge' },
  { value: 'xlarge', key: 'settings.sizeXLarge' },
];

type WelcomeFlowProps = {
  initialLocale: LocaleCode;
  initialTextSize: TextSize;
  theme: ThemeMode;
  isReplay?: boolean;
  onToggleTheme: () => void;
  onComplete: (locale: LocaleCode, textSize: TextSize) => Promise<void>;
};

const NEXT_THEME_LABEL_KEYS: Record<ThemeMode, string> = {
  dark: 'settings.themeOled',
  oled: 'settings.themeLight',
  light: 'settings.themeDark',
};

function getStepDotClass(index: number, current: number): string {
  if (index === current) return 'step-dot active';
  if (index < current) return 'step-dot done';
  return 'step-dot';
}

export default function WelcomeFlow({
  initialLocale,
  initialTextSize,
  theme,
  isReplay = false,
  onToggleTheme,
  onComplete,
}: WelcomeFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [activeClipIndex, setActiveClipIndex] = useState<number>(0);
  const [selectedLocale, setSelectedLocale] = useState<LocaleCode>(initialLocale);
  const [selectedTextSize, setSelectedTextSize] = useState<TextSize>(initialTextSize);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const primaryBtnRef = useRef<HTMLButtonElement | null>(null);

  const visibleSteps = isReplay ? ([1, 2, 3] as const) : ([1, 2, 3, 4] as const);
  const currentStepPos = (visibleSteps as readonly number[]).indexOf(step);
  const currentClip = DEMO_CLIPS[activeClipIndex] ?? DEMO_CLIPS[0];
  const isLastClip = activeClipIndex >= DEMO_CLIPS.length - 1;

  const t = useMemo(() => createTranslator(selectedLocale), [selectedLocale]);

  useEffect(() => {
    const btn = primaryBtnRef.current;
    if (btn && !btn.disabled) {
      btn.focus();
    }
  }, [step, acceptedTerms]);

  useEffect(() => {
    document.documentElement.dataset.textSize = selectedTextSize;
  }, [selectedTextSize]);

  useEffect(() => {
    document.documentElement.lang = selectedLocale;
    document.documentElement.dir = isRtlLocale(selectedLocale) ? 'rtl' : 'ltr';
  }, [selectedLocale]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || step !== 2) return;
    if (videoPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [step, videoPlaying, activeClipIndex]);

  const handleStep2Back = () => {
    if (activeClipIndex > 0) {
      setActiveClipIndex((idx) => idx - 1);
      return;
    }
    setStep(1);
  };

  const handleStep2Next = () => {
    if (!isLastClip) {
      setActiveClipIndex((idx) => idx + 1);
      return;
    }
    setStep(3);
  };

  const handleStep3Primary = () => {
    if (isReplay) {
      void onComplete(selectedLocale, selectedTextSize);
      return;
    }
    setStep(4);
  };

  return (
    <div className="centered-screen">
      <div className="intro-column">
        <div className="intro-topbar">
          <div className="step-dots" aria-label={`${currentStepPos + 1} / ${visibleSteps.length}`}>
            {visibleSteps.map((n, idx) => (
              <span key={n} className={getStepDotClass(idx, currentStepPos)} />
            ))}
          </div>

          <div className="intro-controls">
            {step === 1 && (
              <>
                <select
                  className="intro-select"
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
                <select
                  className="intro-select"
                  aria-label={t('settings.textSize')}
                  value={selectedTextSize}
                  onChange={(e) => setSelectedTextSize(e.target.value as TextSize)}
                >
                  {TEXT_SIZE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {t('settings.textSize')}: {t(opt.key)}
                    </option>
                  ))}
                </select>
              </>
            )}
            <ThemeToggle
              theme={theme}
              label={`${t('settings.theme')}: ${t(NEXT_THEME_LABEL_KEYS[theme])}`}
              onToggle={onToggleTheme}
            />
          </div>
        </div>

        {step === 1 && (
          <>
            <div className="intro-text-hero">
              <div className="intro-brand intro-brand-centered">
                <img src={genettaLogo} alt="TPP Genetta" className="intro-logo" />
                <div>
                  <h1 className="hero-title">{t('welcome.step1Title')}</h1>
                  <p className="muted-text">{t('welcome.tagline')}</p>
                </div>
              </div>

              <div className="intro-text-cards">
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
            </div>

            <div className="intro-footer">
              <div className="welcome-footer-brand">
                <img src={logotpp} alt="ThePuchadesProject" className="welcome-tpp-logo" />
                <span>{t('welcome.byAuthor')}</span>
              </div>
              <button
                ref={primaryBtnRef}
                type="button"
                className="primary"
                onClick={() => {
                  setActiveClipIndex(0);
                  setStep(2);
                }}
              >
                {t('common.next')} →
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="intro-showcase">
              <div className="intro-clip-tabs" role="tablist" aria-label={t('welcome.step1Title')}>
                {DEMO_CLIPS.map((clip, idx) => (
                  <button
                    key={clip.id}
                    type="button"
                    role="tab"
                    aria-selected={activeClipIndex === idx}
                    className={`intro-clip-tab ${activeClipIndex === idx ? 'active' : ''}`}
                    onClick={() => setActiveClipIndex(idx)}
                  >
                    {t(clip.labelKey)}
                  </button>
                ))}
              </div>

              <div className="intro-video-wrap">
                <video
                  key={currentClip.id}
                  ref={videoRef}
                  className="intro-video"
                  src={currentClip.src}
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

              <p className="intro-clip-caption">{t(currentClip.descKey)}</p>
            </div>

            <div className="actions-row" style={{ justifyContent: 'space-between' }}>
              <button type="button" onClick={handleStep2Back}>
                ← {t('common.back')}
              </button>
              <button
                ref={primaryBtnRef}
                type="button"
                className="primary"
                onClick={handleStep2Next}
              >
                {t('common.next')} →
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="hero-title">{t('welcome.step3Title')}</h1>

            <div className="tutorial-list intro-tutorial-grid">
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
              <button
                type="button"
                onClick={() => {
                  setActiveClipIndex(DEMO_CLIPS.length - 1);
                  setStep(2);
                }}
              >
                ← {t('common.back')}
              </button>
              <button
                ref={primaryBtnRef}
                type="button"
                className="primary"
                onClick={handleStep3Primary}
              >
                {isReplay ? t('welcome.finishReplay') : t('common.next')} →
              </button>
            </div>
          </>
        )}

        {step === 4 && !isReplay && (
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
              <button type="button" onClick={() => setStep(3)}>
                ← {t('common.back')}
              </button>
              <button
                ref={primaryBtnRef}
                type="button"
                className="primary"
                disabled={!acceptedTerms}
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
