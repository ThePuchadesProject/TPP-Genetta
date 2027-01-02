import { formatRemaining } from '../media/playerUtils';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type PlayerSleepTimerSectionProps = {
  t: TranslateFn;
  sleepTimerEndsAt: number | null;
  nowMs: number;
  onSelectMinutes: (minutes: number | null) => void;
};

const TIMER_OPTIONS: Array<number | null> = [null, 15, 30, 60];

export default function PlayerSleepTimerSection({
  t,
  sleepTimerEndsAt,
  nowMs,
  onSelectMinutes,
}: PlayerSleepTimerSectionProps) {
  return (
    <section className="media-section">
      <div className="slider-label">
        <span className="section-title">{t('media.sleepTimer')}</span>
        {sleepTimerEndsAt && (
          <span className="field-hint">
            {formatRemaining(sleepTimerEndsAt, nowMs)}
          </span>
        )}
      </div>
      <div className="speed-row">
        {TIMER_OPTIONS.map((mins) => {
          const isOffActive = mins === null && sleepTimerEndsAt === null;
          return (
            <button
              key={mins ?? 'off'}
              type="button"
              className={isOffActive ? 'option-active' : ''}
              onClick={() => onSelectMinutes(mins)}
            >
              {mins === null ? t('media.timerOff') : `${mins}m`}
            </button>
          );
        })}
      </div>
    </section>
  );
}
