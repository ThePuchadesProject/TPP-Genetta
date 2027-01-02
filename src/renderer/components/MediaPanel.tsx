import { useEffect, useState } from 'react';
import {
  DEFAULT_IMAGE_FILTER,
  IMAGE_FILTER_PRESETS,
  type ImageFilterProfile,
  type MediaControlAction,
  type VideoFitMode,
  type VideoStatsPayload,
  type WebStatePayload,
} from '../../shared/types.js';

type MediaPanelProps = {
  webState: WebStatePayload;
  gamepadConnected: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
  onControl: (action: MediaControlAction, value?: number) => Promise<void>;
  onFilterChange: (filter: ImageFilterProfile) => void;
  onApplyFilterAll: (filter: ImageFilterProfile) => void;
  onSwitchTab: (tabId: string) => void;
  onToggleTabMute: (tabId: string) => void;
  onPauseAll: () => void;
  onSoloAudio: () => void;
  onUnmuteAll: () => void;
  onSetSleepTimer: (minutes: number | null) => void;
  onClose: () => void;
  previewStats?: VideoStatsPayload;
  highlighted?: boolean;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];
const TIMER_OPTIONS: Array<number | null> = [null, 15, 30, 60];

function formatRemaining(endsAt: number, now: number): string {
  const sec = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function MediaPanel({
  webState,
  gamepadConnected,
  t,
  onControl,
  onFilterChange,
  onApplyFilterAll,
  onSwitchTab,
  onToggleTabMute,
  onPauseAll,
  onSoloAudio,
  onUnmuteAll,
  onSetSleepTimer,
  onClose,
  previewStats,
  highlighted = false,
}: MediaPanelProps) {
  const [stats, setStats] = useState<VideoStatsPayload | null>(previewStats ?? null);
  const [filter, setFilter] = useState<ImageFilterProfile>(webState.activeFilter);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setFilter(webState.activeFilter);
  }, [webState.activeDomain, webState.activeFilter]);

  useEffect(() => {
    if (previewStats) {
      setStats(previewStats);
      return;
    }
    let active = true;
    const poll = async () => {
      try {
        const next = await window.genetta.getMediaStats();
        if (active) setStats(next);
      } catch {
        // Ignore transient poll errors
      }
    };
    void poll();
    const timer = window.setInterval(() => {
      void poll();
      setNowMs(Date.now());
    }, 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [webState.activeTabId, previewStats]);

  const updateFilter = (key: keyof ImageFilterProfile, value: number) => {
    const next: ImageFilterProfile = { ...filter, [key]: value };
    setFilter(next);
    onFilterChange(next);
  };

  const resetFilters = () => {
    const next = { ...DEFAULT_IMAGE_FILTER };
    setFilter(next);
    onFilterChange(next);
  };

  const mediaDisabled = !stats?.hasMedia;
  const isMultiView = webState.multiView.layout !== 'single';
  const assignedSlots = webState.multiView.slots.filter((s) => Boolean(s.tabId));
  const activeTab = webState.tabs.find((x) => x.id === webState.activeTabId);

  return (
    <aside
      className={`media-panel ${webState.isFullscreen || !webState.barVisible ? 'fullscreen' : ''} ${highlighted ? 'tour-highlight' : ''}`}
      aria-label={t('media.panelTitle')}
    >
      <div className="media-panel-header">
        <strong>{t('media.panelTitle')}</strong>
        <div className="row-inline">
          {gamepadConnected && (
            <span
              className="gamepad-hint-pill"
              title={t('controls.l1r1SwitchHint')}
            >
              L1 / R1
            </span>
          )}
          <button
            type="button"
            className="icon-btn"
            title={t('common.close')}
            aria-label={t('common.close')}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
      </div>

      {isMultiView && assignedSlots.length > 0 && (
        <section className="media-section">
          <div className="slider-label">
            <span className="section-title">{t('multiview.controllingSlot')}</span>
            <span className="field-hint" style={{ maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeTab?.title ?? ''}
            </span>
          </div>
          <div className="panel-slot-pills">
            {assignedSlots.map((slot, idx) => {
              const id = slot.tabId as string;
              const tab = webState.tabs.find((x) => x.id === id);
              const isSelected = id === webState.activeTabId;
              return (
                <button
                  key={slot.slotIndex}
                  type="button"
                  className={isSelected ? 'option-active' : ''}
                  title={tab?.title}
                  onClick={() => onSwitchTab(id)}
                >
                  {idx + 1}
                  {tab?.isMuted ? ' 🔇' : ''}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Controls */}
      <section className="media-section">
        <span className="section-title">{t('media.controls')}</span>
        <div className="option-row">
          <button
            type="button"
            disabled={mediaDisabled}
            onClick={() => {
              void onControl('seek-back');
            }}
          >
            -10s
          </button>
          <button
            type="button"
            className="primary"
            disabled={mediaDisabled}
            onClick={() => {
              void onControl('toggle-play');
            }}
          >
            {stats?.hasMedia && !stats.paused ? t('media.pause') : t('media.play')}
          </button>
          <button
            type="button"
            disabled={mediaDisabled}
            onClick={() => {
              void onControl('seek-forward');
            }}
          >
            +10s
          </button>
        </div>

        {activeTab && (
          <button
            type="button"
            className={activeTab.isMuted ? 'option-active' : ''}
            onClick={() => onToggleTabMute(activeTab.id)}
          >
            {activeTab.isMuted
              ? `🔇 ${t('audio.unmute')}`
              : `🔊 ${t('audio.mute')}`}
          </button>
        )}

        {isMultiView && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <button type="button" onClick={onPauseAll}>
              {t('multiview.pauseAll')}
            </button>
            <div className="row-inline">
              <button type="button" style={{ flex: 1 }} onClick={onSoloAudio}>
                {t('multiview.soloAudioShort')}
              </button>
              <button type="button" style={{ flex: 1 }} onClick={onUnmuteAll}>
                {t('multiview.unmuteAll')}
              </button>
            </div>
          </div>
        )}

        <div className="slider-field">
          <div className="slider-label">
            <span>{t('media.volume')}</span>
            <button
              type="button"
              className="tab-item-main"
              disabled={mediaDisabled}
              onClick={() => {
                void onControl('toggle-mute');
              }}
            >
              {stats?.muted ? t('media.muted') : `${Math.round((stats?.volume ?? 1) * 100)}%`}
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            disabled={mediaDisabled}
            value={stats?.muted ? 0 : stats?.volume ?? 1}
            onChange={(e) => {
              void onControl('set-volume', Number(e.target.value));
            }}
          />
        </div>

        <div className="slider-field">
          <span className="field-hint">{t('media.speed')}</span>
          <div className="speed-row">
            {SPEED_OPTIONS.map((rate) => {
              const active = stats?.hasMedia && Math.abs(stats.playbackRate - rate) < 0.01;
              return (
                <button
                  key={rate}
                  type="button"
                  disabled={mediaDisabled}
                  className={active ? 'option-active' : ''}
                  onClick={() => {
                    void onControl('set-rate', rate);
                  }}
                >
                  {rate}×
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="media-section">
        <div className="slider-label">
          <span className="section-title">{t('media.filters')}</span>
          <div className="row-inline">
            {isMultiView && (
              <button
                type="button"
                className="tab-item-main"
                onClick={() => onApplyFilterAll(filter)}
              >
                {t('multiview.applyFiltersAll')}
              </button>
            )}
            <button type="button" className="tab-item-main" onClick={resetFilters}>
              {t('media.reset')}
            </button>
          </div>
        </div>
        {webState.activeDomain && (
          <span className="field-hint">{webState.activeDomain}</span>
        )}

        <div className="filter-preset-row">
          {IMAGE_FILTER_PRESETS.map((preset) => {
            const p = preset.filter;
            const active =
              Math.abs(filter.brightness - p.brightness) < 0.01 &&
              Math.abs(filter.contrast - p.contrast) < 0.01 &&
              Math.abs(filter.saturate - p.saturate) < 0.01 &&
              Math.abs(filter.sharpness - p.sharpness) < 0.01 &&
              Math.abs(filter.gamma - p.gamma) < 0.01 &&
              Math.abs(filter.warmth - p.warmth) < 0.01 &&
              Math.abs(filter.blackLift - p.blackLift) < 0.01;
            const presetLabelMap: Record<string, string> = {
              standard: 'media.presetStandard',
              cinema: 'media.presetCinema',
              sports: 'media.presetSports',
              anime: 'media.presetAnime',
              night: 'media.presetNight',
              darkLift: 'media.presetDarkLift',
              vivid: 'media.presetVivid',
              documentary: 'media.presetDocumentary',
            };
            const labelKey = presetLabelMap[preset.id] ?? 'media.presetDarkLift';
            return (
              <button
                key={preset.id}
                type="button"
                className={active ? 'option-active' : ''}
                onClick={() => {
                  const next: ImageFilterProfile = { ...p, fitMode: filter.fitMode };
                  setFilter(next);
                  onFilterChange(next);
                }}
              >
                {t(labelKey)}
              </button>
            );
          })}
        </div>

        <div className="slider-field">
          <div className="slider-label">
            <span>{t('media.brightness')}</span>
            <span className="field-hint">{Math.round(filter.brightness * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={1.5}
            step={0.02}
            value={filter.brightness}
            onChange={(e) => updateFilter('brightness', Number(e.target.value))}
          />
        </div>

        <div className="slider-field">
          <div className="slider-label">
            <span>{t('media.contrast')}</span>
            <span className="field-hint">{Math.round(filter.contrast * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={1.5}
            step={0.02}
            value={filter.contrast}
            onChange={(e) => updateFilter('contrast', Number(e.target.value))}
          />
        </div>

        <div className="slider-field">
          <div className="slider-label">
            <span>{t('media.saturate')}</span>
            <span className="field-hint">{Math.round(filter.saturate * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={2}
            step={0.05}
            value={filter.saturate}
            onChange={(e) => updateFilter('saturate', Number(e.target.value))}
          />
        </div>

        <div className="slider-field">
          <div className="slider-label">
            <span>{t('media.sharpness')}</span>
            <span className="field-hint">{Math.round(filter.sharpness * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={filter.sharpness}
            onChange={(e) => updateFilter('sharpness', Number(e.target.value))}
          />
        </div>

        <div className="slider-field">
          <div className="slider-label">
            <span>{t('media.gamma')}</span>
            <span className="field-hint">{filter.gamma.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.6}
            max={1.4}
            step={0.02}
            value={filter.gamma}
            onChange={(e) => updateFilter('gamma', Number(e.target.value))}
          />
        </div>

        <div className="slider-field">
          <div className="slider-label">
            <span>{t('media.warmth')}</span>
            <span className="field-hint">
              {filter.warmth > 0 ? '+' : ''}
              {Math.round(filter.warmth * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.05}
            value={filter.warmth}
            onChange={(e) => updateFilter('warmth', Number(e.target.value))}
          />
        </div>

        <div className="slider-field">
          <div className="slider-label">
            <span>{t('media.blackLift')}</span>
            <span className="field-hint">
              {Math.round(filter.blackLift * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={0.35}
            step={0.01}
            value={filter.blackLift}
            onChange={(e) => updateFilter('blackLift', Number(e.target.value))}
          />
        </div>

        <div className="slider-field">
          <span className="field-hint">{t('media.fitMode')}</span>
          <div className="fit-mode-row">
            {(['contain', 'cover', 'zoom219', 'fill'] as VideoFitMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={filter.fitMode === mode ? 'option-active' : ''}
                onClick={() => {
                  const next: ImageFilterProfile = { ...filter, fitMode: mode };
                  setFilter(next);
                  onFilterChange(next);
                }}
              >
                {t(
                  mode === 'contain'
                    ? 'media.fitContain'
                    : mode === 'cover'
                      ? 'media.fitCover'
                      : mode === 'zoom219'
                        ? 'media.fitZoom219'
                        : 'media.fitFill',
                )}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Sleep timer */}
      <section className="media-section">
        <div className="slider-label">
          <span className="section-title">{t('media.sleepTimer')}</span>
          {webState.sleepTimerEndsAt && (
            <span className="field-hint">
              {formatRemaining(webState.sleepTimerEndsAt, nowMs)}
            </span>
          )}
        </div>
        <div className="speed-row">
          {TIMER_OPTIONS.map((mins) => {
            const isActive =
              mins === null
                ? !webState.sleepTimerEndsAt
                : Boolean(
                    webState.sleepTimerEndsAt &&
                      Math.abs(webState.sleepTimerEndsAt - nowMs - mins * 60_000) <=
                        mins * 60_000,
                  );
            return (
              <button
                key={String(mins)}
                type="button"
                className={mins === null && isActive ? 'option-active' : ''}
                onClick={() => onSetSleepTimer(mins)}
              >
                {mins === null ? t('media.timerOff') : `${mins}m`}
              </button>
            );
          })}
        </div>
      </section>

      {/* Stats */}
      <section className="media-section">
        <span className="section-title">{t('media.stats')}</span>
        {stats && stats.hasVideo ? (
          <>
            <dl className="stats-grid">
              <dt>{t('media.resolution')}</dt>
              <dd>
                {stats.width}×{stats.height}
              </dd>
              <dt>{t('media.fps')}</dt>
              <dd>{stats.fps !== null ? `${stats.fps}` : '—'}</dd>
              {(stats.suggestedHzOptions.length > 0 || stats.suggestedHz) && (
                <>
                  <dt>{t('media.recommendedHz')}</dt>
                  <dd className="hz-advice">
                    {(stats.suggestedHzOptions.length > 0
                      ? stats.suggestedHzOptions
                      : [stats.suggestedHz]
                    ).join(' / ')}{' '}
                    Hz
                  </dd>
                </>
              )}
              <dt>{t('media.dropped')}</dt>
              <dd>
                {stats.droppedFrames} / {stats.totalFrames}
              </dd>
              <dt>{t('media.decoder')}</dt>
              <dd>{stats.decodeMode === 'hardware' ? 'VA-API' : 'CPU'}</dd>
            </dl>
            {(stats.suggestedHzOptions.length > 0 || stats.suggestedHz) && (
              <p className="field-hint" style={{ margin: '4px 0 0' }}>
                {t('media.hzHint')}
              </p>
            )}
          </>
        ) : (
          <p className="field-hint" style={{ margin: 0 }}>
            {t('media.noVideo')}
          </p>
        )}
        {(webState.shieldEnabled || webState.blockedRequestsCount > 0) && (
          <div className="shield-badge">
            <span aria-hidden="true">🛡</span>
            <span>
              {t('shield.blockedCount', { count: webState.blockedRequestsCount })}
            </span>
          </div>
        )}
      </section>
    </aside>
  );
}
