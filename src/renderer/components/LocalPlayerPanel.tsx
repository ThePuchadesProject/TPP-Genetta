import {
  DEFAULT_IMAGE_FILTER,
  type ImageFilterProfile,
  type LocalEmbeddedAudioTrack,
  type LocalEmbeddedSubtitleTrack,
  type LocalMediaItem,
  type LocalMediaProbeResult,
  type OnlineSubtitleResult,
} from '../../shared/types.js';
import PlayerImageFilterSection from './PlayerImageFilterSection';
import PlayerSleepTimerSection from './PlayerSleepTimerSection';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type NativeAudioTrackInfo = {
  index: number;
  label: string;
  language: string;
  enabled: boolean;
};

type NativeTextTrackInfo = {
  index: number;
  label: string;
  language: string;
};

type LocalPlayerPanelProps = {
  t: TranslateFn;
  activeItem: LocalMediaItem | null;
  paused: boolean;
  playbackRate: number;
  audioBoost: number;
  audioNightMode: boolean;
  audioVoiceBoost: boolean;
  probeResult: LocalMediaProbeResult | null;
  nativeAudioTracks: NativeAudioTrackInfo[];
  activeNativeAudioIdx: number;
  transcodedStreamIndex: number | null;
  nativeTextTracks: NativeTextTrackInfo[];
  subtitleName: string | null;
  activeSubKey: string;
  extractingSubIdx: number | null;
  subExtractError: string | null;
  subSearchOpen: boolean;
  subSearchQuery: string;
  subSearchLang: string;
  subSearching: boolean;
  subSearchResults: OnlineSubtitleResult[] | null;
  subSearchError: string | null;
  downloadingSubId: number | null;
  subRemaining: number | null;
  hasLastDownloadedSub: boolean;
  subSavedMessage: string | null;
  hasOpenSubtitlesApiKey: boolean;
  subtitleOffsetSec: number;
  imageFilter: ImageFilterProfile;
  sleepTimerEndsAt: number | null;
  nowMs: number;
  formatEmbeddedAudioLabel: (track: LocalEmbeddedAudioTrack, index: number) => string;
  formatEmbeddedSubLabel: (track: LocalEmbeddedSubtitleTrack, index: number) => string;
  onClose: () => void;
  onSeekBy: (delta: number) => void;
  onTogglePlay: () => void;
  onRateChange: (rate: number) => void;
  onAudioBoostChange: (value: number) => void;
  onAudioNightModeChange: (checked: boolean) => void;
  onAudioVoiceBoostChange: (checked: boolean) => void;
  onSelectEmbeddedAudioTrack: (track: LocalEmbeddedAudioTrack, index: number) => void;
  onSelectNativeAudioTrack: (index: number) => void;
  onSelectOffSubtitle: () => void;
  onSelectAutoSubtitle: () => void;
  onSelectEmbeddedSubtitle: (track: LocalEmbeddedSubtitleTrack) => void;
  onSelectNativeTextTrack: (index: number, label: string) => void;
  onLoadSubtitle: () => void;
  onToggleSubSearch: () => void;
  onChangeSubSearchQuery: (value: string) => void;
  onChangeSubSearchLang: (value: string) => void;
  onSearchOnlineSubtitles: () => void;
  onSearchWebSubtitles: () => void;
  onDownloadOnlineSubtitle: (item: OnlineSubtitleResult) => void;
  onSaveDownloadedSubtitle: () => void;
  onAdjustSubtitleOffset: (delta: number) => void;
  onResetSubtitleOffset: () => void;
  onChangeFilter: (next: ImageFilterProfile) => void;
  onSelectSleepTimer: (minutes: number | null) => void;
};

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

const SUBTITLE_LANG_OPTIONS: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'es', label: 'Español (ES)' },
  { code: 'en', label: 'English (EN)' },
  { code: 'ca', label: 'Català / Valencià (CA)' },
  { code: 'eu', label: 'Euskara (EU)' },
  { code: 'gl', label: 'Galego (GL)' },
  { code: 'fr', label: 'Français (FR)' },
  { code: 'de', label: 'Deutsch (DE)' },
  { code: 'it', label: 'Italiano (IT)' },
  { code: 'pt-pt', label: 'Português (PT)' },
  { code: 'pt-br', label: 'Português (BR)' },
  { code: 'nl', label: 'Nederlands (NL)' },
  { code: 'ja', label: '日本語 (JA)' },
  { code: 'ko', label: '한국어 (KO)' },
  { code: 'zh-cn', label: '中文 (ZH)' },
  { code: 'pl', label: 'Polski (PL)' },
  { code: 'ar', label: 'العربية (AR)' },
  { code: 'ru', label: 'Русский (RU)' },
  { code: 'tr', label: 'Türkçe (TR)' },
  { code: 'all', label: '*' },
];

export default function LocalPlayerPanel({
  t,
  activeItem,
  paused,
  playbackRate,
  audioBoost,
  audioNightMode,
  audioVoiceBoost,
  probeResult,
  nativeAudioTracks,
  activeNativeAudioIdx,
  transcodedStreamIndex,
  nativeTextTracks,
  subtitleName,
  activeSubKey,
  extractingSubIdx,
  subExtractError,
  subSearchOpen,
  subSearchQuery,
  subSearchLang,
  subSearching,
  subSearchResults,
  subSearchError,
  downloadingSubId,
  subRemaining,
  hasLastDownloadedSub,
  subSavedMessage,
  hasOpenSubtitlesApiKey,
  subtitleOffsetSec,
  imageFilter,
  sleepTimerEndsAt,
  nowMs,
  formatEmbeddedAudioLabel,
  formatEmbeddedSubLabel,
  onClose,
  onSeekBy,
  onTogglePlay,
  onRateChange,
  onAudioBoostChange,
  onAudioNightModeChange,
  onAudioVoiceBoostChange,
  onSelectEmbeddedAudioTrack,
  onSelectNativeAudioTrack,
  onSelectOffSubtitle,
  onSelectAutoSubtitle,
  onSelectEmbeddedSubtitle,
  onSelectNativeTextTrack,
  onLoadSubtitle,
  onToggleSubSearch,
  onChangeSubSearchQuery,
  onChangeSubSearchLang,
  onSearchOnlineSubtitles,
  onSearchWebSubtitles,
  onDownloadOnlineSubtitle,
  onSaveDownloadedSubtitle,
  onAdjustSubtitleOffset,
  onResetSubtitleOffset,
  onChangeFilter,
  onSelectSleepTimer,
}: LocalPlayerPanelProps) {
  const showAudioTracks =
    nativeAudioTracks.length > 1 ||
    Boolean(
      probeResult &&
        (probeResult.audioTracks.length > 1 ||
          probeResult.audioTracks.some((track) => !track.chromiumSupported)),
    );

  const showSubtitleTracks = Boolean(
    activeItem &&
      ((probeResult && probeResult.subtitleTracks.length > 0) ||
        nativeTextTracks.length > 0 ||
        activeItem.autoSubtitleVtt),
  );

  return (
    <aside className="livetv-panel" aria-label={t('media.panelTitle')}>
      <div className="media-panel-header">
        <strong>{t('media.panelTitle')}</strong>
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

      <section className="media-section">
        <span className="section-title">{t('media.controls')}</span>
        <div className="option-row">
          <button type="button" onClick={() => onSeekBy(-10)}>
            -10s
          </button>
          <button type="button" className="primary" onClick={onTogglePlay}>
            {paused ? t('media.play') : t('media.pause')}
          </button>
          <button type="button" onClick={() => onSeekBy(10)}>
            +10s
          </button>
        </div>

        <div className="slider-field">
          <span className="field-hint">{t('media.speed')}</span>
          <div className="speed-row">
            {SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                className={Math.abs(playbackRate - rate) < 0.01 ? 'option-active' : ''}
                onClick={() => onRateChange(rate)}
              >
                {rate}×
              </button>
            ))}
          </div>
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

      {activeItem?.kind === 'video' && (
        <>
          {showAudioTracks && (
            <section className="media-section">
              <span className="section-title">{t('local.audioTracks')}</span>
              <div className="local-track-list">
                {probeResult && probeResult.audioTracks.length > 0
                  ? probeResult.audioTracks.map((track, idx) => {
                      const hasNative = idx < nativeAudioTracks.length;
                      const isTranscoded = transcodedStreamIndex === track.streamIndex;
                      const isActive =
                        transcodedStreamIndex !== null
                          ? isTranscoded
                          : hasNative && activeNativeAudioIdx === idx;
                      return (
                        <button
                          key={track.streamIndex}
                          type="button"
                          className={`local-track-btn ${isActive ? 'option-active' : ''}`}
                          onClick={() => onSelectEmbeddedAudioTrack(track, idx)}
                        >
                          <span>{formatEmbeddedAudioLabel(track, idx)}</span>
                          {!track.chromiumSupported && (
                            <span className="field-hint">FFmpeg → AAC</span>
                          )}
                        </button>
                      );
                    })
                  : nativeAudioTracks.map((track) => {
                      const label = [
                        track.language ? track.language.toUpperCase() : '',
                        track.label || `#${track.index + 1}`,
                      ]
                        .filter(Boolean)
                        .join(' · ');
                      return (
                        <button
                          key={track.index}
                          type="button"
                          className={`local-track-btn ${activeNativeAudioIdx === track.index ? 'option-active' : ''}`}
                          onClick={() => onSelectNativeAudioTrack(track.index)}
                        >
                          <span>{label}</span>
                        </button>
                      );
                    })}
              </div>
            </section>
          )}

          <section className="media-section">
            <div className="slider-label">
              <span className="section-title">{t('m3u.subtitles')}</span>
              {subtitleName && (
                <button
                  type="button"
                  className="tab-item-main"
                  onClick={onSelectOffSubtitle}
                >
                  {t('m3u.subtitlesOff')}
                </button>
              )}
            </div>

            {showSubtitleTracks && (
              <div className="local-track-list">
                <button
                  type="button"
                  className={`local-track-btn ${activeSubKey === 'off' ? 'option-active' : ''}`}
                  onClick={onSelectOffSubtitle}
                >
                  <span>{t('m3u.subtitlesOff')}</span>
                </button>

                {activeItem.autoSubtitleVtt && (
                  <button
                    type="button"
                    className={`local-track-btn ${activeSubKey === 'auto' ? 'option-active' : ''}`}
                    onClick={onSelectAutoSubtitle}
                  >
                    <span>{activeItem.autoSubtitleName ?? 'Subtitle'}</span>
                  </button>
                )}

                {probeResult && probeResult.subtitleTracks.length > 0
                  ? probeResult.subtitleTracks.map((track) => {
                      const key = `emb-${track.streamIndex}`;
                      const isBusy = extractingSubIdx === track.streamIndex;
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`local-track-btn ${activeSubKey === key ? 'option-active' : ''}`}
                          disabled={!track.extractable || extractingSubIdx !== null}
                          onClick={() => onSelectEmbeddedSubtitle(track)}
                        >
                          <span>
                            {isBusy
                              ? t('local.extractingSubtitle')
                              : formatEmbeddedSubLabel(track, track.subOrder)}
                          </span>
                          {!track.extractable && (
                            <span className="field-hint">
                              {t('local.bitmapSubUnsupported')}
                            </span>
                          )}
                        </button>
                      );
                    })
                  : nativeTextTracks.map((track) => {
                      const key = `native-${track.index}`;
                      const label = [
                        track.language ? track.language.toUpperCase() : '',
                        track.label,
                      ]
                        .filter(Boolean)
                        .join(' · ');
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`local-track-btn ${activeSubKey === key ? 'option-active' : ''}`}
                          onClick={() => onSelectNativeTextTrack(track.index, label)}
                        >
                          <span>{label}</span>
                        </button>
                      );
                    })}
              </div>
            )}

            {subExtractError && <span className="field-error">{subExtractError}</span>}

            <div className="row-inline" style={{ flexWrap: 'wrap' }}>
              <button type="button" onClick={onLoadSubtitle}>
                {t('local.loadSubtitle')}
              </button>
              <button
                type="button"
                className={subSearchOpen ? 'option-active' : ''}
                onClick={onToggleSubSearch}
              >
                {t('local.searchSubtitlesOnline')}
              </button>
            </div>

            {subSearchOpen && (
              <div className="local-sub-search-box">
                <input
                  type="search"
                  value={subSearchQuery}
                  onChange={(e) => onChangeSubSearchQuery(e.target.value)}
                  placeholder={t('local.subQueryPlaceholder')}
                  aria-label={t('local.subQueryPlaceholder')}
                />
                <select
                  value={subSearchLang}
                  aria-label={t('local.subLanguage')}
                  onChange={(e) => onChangeSubSearchLang(e.target.value)}
                >
                  {SUBTITLE_LANG_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.code === 'all' ? t('local.subLanguageAll') : opt.label}
                    </option>
                  ))}
                </select>
                <div className="row-inline" style={{ flexWrap: 'wrap' }}>
                  {hasOpenSubtitlesApiKey && (
                    <button
                      type="button"
                      className="primary"
                      disabled={subSearching}
                      onClick={onSearchOnlineSubtitles}
                    >
                      {subSearching ? t('local.subSearching') : t('local.subSearchBtn')}
                    </button>
                  )}
                  <button type="button" onClick={onSearchWebSubtitles}>
                    {t('local.subSearchWeb')}
                  </button>
                </div>
                {!hasOpenSubtitlesApiKey && (
                  <span className="field-hint">{t('local.subErrorMissingKey')}</span>
                )}
                {subSearchError && <span className="field-error">{subSearchError}</span>}
                {subRemaining !== null && (
                  <span className="field-hint">
                    {t('local.subRemaining', { count: subRemaining })}
                  </span>
                )}
                {subSearchResults && subSearchResults.length === 0 && (
                  <span className="field-hint">{t('local.subNoResults')}</span>
                )}
                {subSearchResults && subSearchResults.length > 0 && (
                  <div className="local-sub-results">
                    {subSearchResults.map((item) => (
                      <button
                        key={item.fileId}
                        type="button"
                        className={`local-sub-result-row ${activeSubKey === `online-${item.fileId}` ? 'option-active' : ''}`}
                        disabled={downloadingSubId !== null}
                        onClick={() => onDownloadOnlineSubtitle(item)}
                      >
                        <span
                          className="local-sub-result-name"
                          title={item.release || item.fileName}
                        >
                          {downloadingSubId === item.fileId
                            ? t('local.subDownloading')
                            : item.release || item.fileName}
                        </span>
                        <span className="local-sub-result-meta">
                          {item.hashMatch && (
                            <span className="local-sub-badge">
                              {t('local.subExactMatch')}
                            </span>
                          )}
                          <span>{item.language.toUpperCase()}</span>
                          <span>↓ {item.downloadCount}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {subtitleName && (
              <>
                <span className="field-hint">{subtitleName}</span>
                {hasLastDownloadedSub && (
                  <button type="button" onClick={onSaveDownloadedSubtitle}>
                    {t('local.subSaveNextToVideo')}
                  </button>
                )}
                {subSavedMessage && <span className="field-hint">{subSavedMessage}</span>}
                <div className="slider-field">
                  <span className="field-hint">{t('m3u.subtitleSync')}</span>
                  <div className="subtitle-sync-row">
                    <button
                      type="button"
                      onClick={() => onAdjustSubtitleOffset(-0.5)}
                    >
                      -0.5s
                    </button>
                    <button
                      type="button"
                      className={`subtitle-sync-value ${Math.abs(subtitleOffsetSec) > 0.01 ? 'active' : ''}`}
                      onClick={onResetSubtitleOffset}
                    >
                      {subtitleOffsetSec > 0 ? '+' : ''}
                      {subtitleOffsetSec.toFixed(1)}s
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustSubtitleOffset(0.5)}
                    >
                      +0.5s
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>

          <PlayerImageFilterSection
            t={t}
            imageFilter={imageFilter}
            onChangeFilter={onChangeFilter}
            onReset={() => onChangeFilter({ ...DEFAULT_IMAGE_FILTER })}
          />
        </>
      )}

      <PlayerSleepTimerSection
        t={t}
        sleepTimerEndsAt={sleepTimerEndsAt}
        nowMs={nowMs}
        onSelectMinutes={onSelectSleepTimer}
      />
    </aside>
  );
}
