import { useEffect, useMemo, useRef, useState } from 'react';

export type TourTarget =
  | 'services'
  | 'actions'
  | 'sources'
  | 'profiles'
  | 'settings'
  | 'mock-webbar'
  | 'mock-multiview'
  | 'mock-panel'
  | 'mock-pip'
  | 'mock-controls';

type HomeTourProps = {
  t: (key: string, params?: Record<string, string | number>) => string;
  isGamingMode: boolean;
  isKids?: boolean;
  onHighlightChange: (target: TourTarget | null) => void;
  onFinish: () => void;
}

type TourStep = {
  target: TourTarget;
  titleKey: string;
  bodyKey: string;
}

function ControlsReferenceGrid({
  isGamingMode,
  t,
}: {
  isGamingMode: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const items: Array<{ key: string; label: string }> = [
    { key: 'A', label: t('controls.webClick') },
    { key: 'B', label: t('common.back') },
    { key: 'X', label: t('controls.kbdPlayPause') },
    { key: 'Y', label: t('media.panelTitle') },
    { key: 'L1 / R1', label: t('controls.l1r1SwitchHint') },
    { key: 'View', label: t('web.fullscreen') },
    { key: 'Menu', label: t('web.home') },
    ...(!isGamingMode ? [{ key: 'R3', label: t('web.pip') }] : []),
  ];
  return (
    <div className="tour-controls-grid" aria-hidden="true">
      {items.map((item) => (
        <div key={item.key} className="tour-control-chip">
          <span className="tour-control-key">{item.key}</span>
          <span className="tour-control-label">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function getStepDotClass(index: number, current: number): string {
  if (index === current) return 'step-dot active';
  if (index < current) return 'step-dot done';
  return 'step-dot';
}

export default function HomeTour({
  t,
  isGamingMode,
  isKids = false,
  onHighlightChange,
  onFinish,
}: HomeTourProps) {
  const steps = useMemo<TourStep[]>(() => {
    const list: TourStep[] = [
      { target: 'services', titleKey: 'tour.step1Title', bodyKey: 'tour.step1Body' },
      { target: 'actions', titleKey: 'tour.step2Title', bodyKey: 'tour.step2Body' },
    ];
    if (!isKids) {
      list.push({
        target: 'sources',
        titleKey: 'tour.stepSourcesTitle',
        bodyKey: 'tour.stepSourcesBody',
      });
    }
    list.push(
      { target: 'profiles', titleKey: 'tour.step3Title', bodyKey: 'tour.step3Body' },
      { target: 'settings', titleKey: 'tour.step4Title', bodyKey: 'tour.step4Body' },
      { target: 'mock-webbar', titleKey: 'tour.stepWebBarTitle', bodyKey: 'tour.stepWebBarBody' },
    );
    if (!isKids) {
      list.push({
        target: 'mock-multiview',
        titleKey: 'tour.stepMultiViewTitle',
        bodyKey: 'tour.stepMultiViewBody',
      });
    }
    list.push({
      target: 'mock-panel',
      titleKey: 'tour.stepPanelTitle',
      bodyKey: 'tour.stepPanelBody',
    });
    if (!isGamingMode) {
      list.push({
        target: 'mock-pip',
        titleKey: 'tour.stepPipTitle',
        bodyKey: 'tour.stepPipBody',
      });
    }
    list.push({
      target: 'mock-controls',
      titleKey: 'tour.stepControlsTitle',
      bodyKey: 'tour.stepControlsBody',
    });
    return list;
  }, [isGamingMode, isKids]);

  const [stepIndex, setStepIndex] = useState(0);
  const safeIndex = Math.min(stepIndex, steps.length - 1);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const current = steps[safeIndex];
  const isLast = safeIndex === steps.length - 1;
  const alignLeft =
    current.target === 'mock-multiview' || current.target === 'mock-panel';

  useEffect(() => {
    onHighlightChange(current.target);
    return () => onHighlightChange(null);
  }, [current.target, onHighlightChange]);

  useEffect(() => {
    nextBtnRef.current?.focus();
  }, [safeIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onFinish();
        return;
      }
      if (e.key === 'Tab' && cardRef.current) {
        const buttons = Array.from(
          cardRef.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
        );
        if (buttons.length === 0) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (!active || !cardRef.current.contains(active) || active === first) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || !cardRef.current.contains(active) || active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onFinish]);

  return (
    <div
      className={`tour-overlay ${alignLeft ? 'align-left' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={t(current.titleKey)}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          e.stopPropagation();
          nextBtnRef.current?.focus();
        }
      }}
    >
      <div
        className={`tour-card ${current.target === 'mock-controls' ? 'wide' : ''}`}
        ref={cardRef}
      >
        <div className="tour-header">
          <div className="row-inline" style={{ gap: '10px', alignItems: 'center' }}>
            <div className="step-dots" aria-label={`${safeIndex + 1} / ${steps.length}`}>
              {steps.map((s, idx) => (
                <span key={s.target} className={getStepDotClass(idx, safeIndex)} />
              ))}
            </div>
            <span className="field-hint">
              {safeIndex + 1} / {steps.length}
            </span>
          </div>
          <button type="button" onClick={onFinish}>
            {t('tour.skip')}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{t(current.titleKey)}</h2>
          <p className="muted-text" style={{ margin: 0 }}>
            {t(current.bodyKey)}
          </p>
        </div>

        {current.target === 'mock-controls' && (
          <ControlsReferenceGrid isGamingMode={isGamingMode} t={t} />
        )}

        <div className="actions-row" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
          >
            ← {t('common.back')}
          </button>
          <button
            ref={nextBtnRef}
            type="button"
            className="primary"
            onClick={() => {
              if (isLast) {
                onFinish();
              } else {
                setStepIndex((i) => i + 1);
              }
            }}
          >
            {isLast ? t('common.done') : `${t('common.next')} →`}
          </button>
        </div>
      </div>
    </div>
  );
}
