import { useEffect, useRef, useState } from 'react';

export type TourTarget = 'services' | 'actions' | 'profiles' | 'settings' | 'web';

interface HomeTourProps {
  t: (key: string, params?: Record<string, string | number>) => string;
  onHighlightChange: (target: TourTarget | null) => void;
  onFinish: () => void;
}

const TOUR_STEPS: ReadonlyArray<{ target: TourTarget; titleKey: string; bodyKey: string }> = [
  { target: 'services', titleKey: 'tour.step1Title', bodyKey: 'tour.step1Body' },
  { target: 'actions', titleKey: 'tour.step2Title', bodyKey: 'tour.step2Body' },
  { target: 'profiles', titleKey: 'tour.step3Title', bodyKey: 'tour.step3Body' },
  { target: 'settings', titleKey: 'tour.step4Title', bodyKey: 'tour.step4Body' },
  { target: 'web', titleKey: 'tour.step5Title', bodyKey: 'tour.step5Body' },
];

export function HomeTour({ t, onHighlightChange, onFinish }: HomeTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const current = TOUR_STEPS[stepIndex];
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  useEffect(() => {
    onHighlightChange(current.target === 'web' ? null : current.target);
    return () => onHighlightChange(null);
  }, [current.target, onHighlightChange]);

  useEffect(() => {
    nextBtnRef.current?.focus();
  }, [stepIndex]);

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
      className="tour-overlay"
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
      <div className="tour-card" ref={cardRef}>
        <div className="tour-header">
          <div className="step-dots" aria-label={`${stepIndex + 1} / ${TOUR_STEPS.length}`}>
            {TOUR_STEPS.map((s, idx) => (
              <span
                key={s.target}
                className={`step-dot ${idx === stepIndex ? 'active' : idx < stepIndex ? 'done' : ''}`}
              />
            ))}
          </div>
          <button type="button" onClick={onFinish}>
            {t('tour.skip')}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{t(current.titleKey)}</h2>
          <p className="muted-text">{t(current.bodyKey)}</p>
        </div>

        <div className="actions-row" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            disabled={stepIndex === 0}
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
