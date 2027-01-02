import type { RefObject } from 'react';
import type { ImageFilterProfile, M3uChannel } from '../../shared/types.js';
import PlayerImageFilterSection from './PlayerImageFilterSection';
import PlayerSleepTimerSection from './PlayerSleepTimerSection';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type QualityOption = {
  index: number;
  label: string;
  height: number;
  bitrate: number;
};

type TrackOption = {
  index: number;
  label: string;
};

type LiveTvMediaPanelProps = {
  t: TranslateFn;
  gamepadConnected: boolean;
  panelPlayBtnRef: RefObject<HTMLButtonElement | null>;
  selectedChannel: M3uChannel | null;
  paused: boolean;
  muted: boolean;
  volume: number;
  audioBoost: number;
  audioNightMode: boolean;
  audioVoiceBoost: boolean;
  qualities: QualityOption[];
  selectedQuality: number;
  audioTracks: TrackOption[];
  selectedAudioTrack: number;
  subtitleTracks: TrackOption[];
  selectedSubtitleTrack: number;
  subtitleOffsetSec: number;
  imageFilter: ImageFilterProfile;
  sleepTimerEndsAt: number | null;
  nowMs: number;
  onClose: () => void;
  onPrevChannel: () => void;
  onTogglePlay: () => void;
  onNextChannel: () => void;
  onReload: () => void;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onVolumeChange: (value: number) => void;
  onAudioBoostChange: (value: number) => void;
  onAudioNightModeChange: (checked: boolean) => void;
  onAudioVoiceBoostChange: (checked: boolean) => void;
  onQualityChange: (index: number) => void;
  onAudioTrackChange: (index: number) => void;
  onSubtitleTrackChange: (index: number) => void;
  onAdjustSubtitleOffset: (delta: number) => void;
  onResetSubtitleOffset: () => void;
  onChangeImageFilter: (next: ImageFilterProfile) => void;
  onResetImageFilters: () => void;
  onSelectSleepTimer: (minutes: number | null) => void;
};

export default function LiveTvMediaPanel({
  t,
  gamepadConnected,
  panelPlayBtnRef,
  selectedChannel,
  paused,
  muted,
  volume,
  audioBoost,
  audioNightMode,
  audioVoiceBoost,
  qualities,
  selectedQuality,
  audioTracks,
  selectedAudioTrack,
  subtitleTracks,
  selectedSubtitleTrack,
  subtitleOffsetSec,
  imageFilter,
  sleepTimerEndsAt,
  nowMs,
  onClose,
  onPrevChannel,
  onTogglePlay,
  onNextChannel,
  onReload,
  onToggleFullscreen,
  onToggleMute,
  onVolumeChange,
  onAudioBoostChange,
  onAudioNightModeChange,
  onAudioVoiceBoostChange,
  onQualityChange,
  onAudioTrackChange,
  onSubtitleTrackChange,
  onAdjustSubtitleOffset,
  onResetSubtitleOffset,
  onChangeImageFilter,
  onResetImageFilters,
  onSelectSleepTimer,
}: LiveTvMediaPanelProps) {
  return (
    <aside className="livetv-panel" aria-label={t('media.panelTitle')}>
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

      <section className="media-section">
        <span className="section-title">{t('media.controls')}</span>
        <div className="option-row">
          <button
            type="button"
            title={t('m3u.prevChannel')}
            aria-label={t('m3u.prevChannel')}
            onClick={onPrevChannel}
          >
            ⏮
          </button>
          <button
            ref={panelPlayBtnRef}
            type="button"
            className="primary"
            disabled={!selectedChannel}
            onClick={onTogglePlay}
          >
            {paused ? t('media.play') : t('media.pause')}
          </button>
          <button
            type="button"
            title={t('m3u.nextChannel')}
            aria-label={t('m3u.nextChannel')}
            onClick={onNextChannel}
          >
            ⏭
          </button>
        </div>

        <div className="row-inline">
          <button
            type="button"
            className="web-nav-btn"
            disabled={!selectedChannel}
            onClick={onReload}
          >
            ↻ {t('common.reload')}
          </button>
          <button
            type="button"
            className="web-nav-btn"
            onClick={onToggleFullscreen}
          >
            {t('web.fullscreen')}
          </button>
        </div>

        <div className="slider-field">
          <div className="slider-label">
            <span>{t('media.volume')}</span>
            <button
              type="button"
              className="tab-item-main"
              onClick={onToggleMute}
            >
              {muted ? t('media.muted') : `${Math.round(volume * 100)}%`}
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
          />
        </div>

        <div className="slider-field">
          <div className="slider-label">
            <span>{t('media.audioBoost')}</span>
            <span className="field-hint">{Math.round(audioBoost * 100)}%</span>
          </div>
          <input
            type="range"
            min={1}
            max={2}
            step={0.1}
            value={audioBoost}
            onChange={(e) => onAudioBoostChange(Number(e.target.value))}
          />
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={audioNightMode}
            onChange={(e) => onAudioNightModeChange(e.target.checked)}
          />
          <span>{t('media.audioNightMode')}</span>
        </label>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={audioVoiceBoost}
            onChange={(e) => onAudioVoiceBoostChange(e.target.checked)}
          />
          <span>{t('media.audioVoiceBoost')}</span>
        </label>
      </section>

      <section className="media-section">
        <span className="section-title">{t('m3u.tracksSection')}</span>

        <label className="slider-field">
          <span className="field-hint">{t('m3u.quality')}</span>
          <select
            className="livetv-select"
            value={selectedQuality}
            disabled={qualities.length === 0}
            onChange={(e) => onQualityChange(Number(e.target.value))}
          >
            <option value={-1}>{t('m3u.qualityAuto')}</option>
            {qualities.map((q) => (
              <option key={q.index} value={q.index}>
                {q.label}
              </option>
            ))}
          </select>
        </label>

        {audioTracks.length > 1 && (
          <label className="slider-field">
            <span className="field-hint">{t('m3u.audioTrack')}</span>
            <select
              className="livetv-select"
              value={selectedAudioTrack}
              onChange={(e) => onAudioTrackChange(Number(e.target.value))}
            >
              {audioTracks.map((tr) => (
                <option key={tr.index} value={tr.index}>
                  {tr.label}
                </option>
              ))}
            </select>
          </label>
        )}

        {subtitleTracks.length > 0 && (
          <label className="slider-field">
            <span className="field-hint">{t('m3u.subtitles')}</span>
            <select
              className="livetv-select"
              value={selectedSubtitleTrack}
              onChange={(e) => onSubtitleTrackChange(Number(e.target.value))}
            >
              <option value={-1}>{t('m3u.subtitlesOff')}</option>
              {subtitleTracks.map((tr) => (
                <option key={tr.index} value={tr.index}>
                  {tr.label}
                </option>
              ))}
            </select>
          </label>
        )}

        {selectedSubtitleTrack >= 0 && (
          <div className="slider-field">
            <span className="field-hint">{t('m3u.subtitleSync')}</span>
            <div className="subtitle-sync-row">
              <button type="button" onClick={() => onAdjustSubtitleOffset(-0.5)}>
                -0.5s
              </button>
              <button
                type="button"
                className={`subtitle-sync-value ${Math.abs(subtitleOffsetSec) > 0.01 ? 'active' : ''}`}
                title={t('media.reset')}
                onClick={onResetSubtitleOffset}
              >
                {subtitleOffsetSec > 0 ? '+' : ''}
                {subtitleOffsetSec.toFixed(1)}s
              </button>
              <button type="button" onClick={() => onAdjustSubtitleOffset(0.5)}>
                +0.5s
              </button>
            </div>
          </div>
        )}
      </section>

      <PlayerImageFilterSection
        t={t}
        imageFilter={imageFilter}
        onChangeFilter={onChangeImageFilter}
        onReset={onResetImageFilters}
      />

      <PlayerSleepTimerSection
        t={t}
        sleepTimerEndsAt={sleepTimerEndsAt}
        nowMs={nowMs}
        onSelectMinutes={onSelectSleepTimer}
      />
    </aside>
  );
}
