import {
  IMAGE_FILTER_PRESETS,
  type ImageFilterProfile,
  type VideoFitMode,
} from '../../shared/types.js';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type PlayerImageFilterSectionProps = {
  t: TranslateFn;
  imageFilter: ImageFilterProfile;
  onChangeFilter: (next: ImageFilterProfile) => void;
  onReset: () => void;
};

const PRESET_LABEL_KEYS: Record<string, string> = {
  standard: 'media.presetStandard',
  cinema: 'media.presetCinema',
  sports: 'media.presetSports',
  anime: 'media.presetAnime',
  night: 'media.presetNight',
  darkLift: 'media.presetDarkLift',
  vivid: 'media.presetVivid',
  documentary: 'media.presetDocumentary',
};

const FIT_MODE_OPTIONS: VideoFitMode[] = ['contain', 'cover', 'zoom219', 'fill'];

const FIT_MODE_LABEL_KEYS: Record<VideoFitMode, string> = {
  contain: 'media.fitContain',
  cover: 'media.fitCover',
  zoom219: 'media.fitZoom219',
  fill: 'media.fitFill',
};

function isPresetActive(
  current: ImageFilterProfile,
  preset: Omit<ImageFilterProfile, 'fitMode'>,
): boolean {
  return (
    Math.abs(current.brightness - preset.brightness) < 0.01 &&
    Math.abs(current.contrast - preset.contrast) < 0.01 &&
    Math.abs(current.saturate - preset.saturate) < 0.01 &&
    Math.abs(current.sharpness - preset.sharpness) < 0.01 &&
    Math.abs(current.gamma - preset.gamma) < 0.01 &&
    Math.abs(current.warmth - preset.warmth) < 0.01 &&
    Math.abs(current.blackLift - preset.blackLift) < 0.01
  );
}

export default function PlayerImageFilterSection({
  t,
  imageFilter,
  onChangeFilter,
  onReset,
}: PlayerImageFilterSectionProps) {
  return (
    <section className="media-section">
      <div className="slider-label">
        <span className="section-title">{t('media.filters')}</span>
        <button type="button" className="tab-item-main" onClick={onReset}>
          {t('media.reset')}
        </button>
      </div>

      <div className="filter-preset-row">
        {IMAGE_FILTER_PRESETS.map((preset) => {
          const active = isPresetActive(imageFilter, preset.filter);
          const labelKey = PRESET_LABEL_KEYS[preset.id] ?? 'media.presetDarkLift';
          return (
            <button
              key={preset.id}
              type="button"
              className={active ? 'option-active' : ''}
              onClick={() =>
                onChangeFilter({ ...preset.filter, fitMode: imageFilter.fitMode })
              }
            >
              {t(labelKey)}
            </button>
          );
        })}
      </div>

      <div className="slider-field">
        <div className="slider-label">
          <span>{t('media.brightness')}</span>
          <span className="field-hint">
            {Math.round(imageFilter.brightness * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0.5}
          max={1.5}
          step={0.02}
          value={imageFilter.brightness}
          onChange={(e) =>
            onChangeFilter({ ...imageFilter, brightness: Number(e.target.value) })
          }
        />
      </div>

      <div className="slider-field">
        <div className="slider-label">
          <span>{t('media.contrast')}</span>
          <span className="field-hint">
            {Math.round(imageFilter.contrast * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0.5}
          max={1.5}
          step={0.02}
          value={imageFilter.contrast}
          onChange={(e) =>
            onChangeFilter({ ...imageFilter, contrast: Number(e.target.value) })
          }
        />
      </div>

      <div className="slider-field">
        <div className="slider-label">
          <span>{t('media.saturate')}</span>
          <span className="field-hint">
            {Math.round(imageFilter.saturate * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={2}
          step={0.05}
          value={imageFilter.saturate}
          onChange={(e) =>
            onChangeFilter({ ...imageFilter, saturate: Number(e.target.value) })
          }
        />
      </div>

      <div className="slider-field">
        <div className="slider-label">
          <span>{t('media.sharpness')}</span>
          <span className="field-hint">
            {Math.round(imageFilter.sharpness * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={imageFilter.sharpness}
          onChange={(e) =>
            onChangeFilter({ ...imageFilter, sharpness: Number(e.target.value) })
          }
        />
      </div>

      <div className="slider-field">
        <div className="slider-label">
          <span>{t('media.gamma')}</span>
          <span className="field-hint">{imageFilter.gamma.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0.6}
          max={1.4}
          step={0.02}
          value={imageFilter.gamma}
          onChange={(e) =>
            onChangeFilter({ ...imageFilter, gamma: Number(e.target.value) })
          }
        />
      </div>

      <div className="slider-field">
        <div className="slider-label">
          <span>{t('media.warmth')}</span>
          <span className="field-hint">
            {imageFilter.warmth > 0 ? '+' : ''}
            {Math.round(imageFilter.warmth * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={-1}
          max={1}
          step={0.05}
          value={imageFilter.warmth}
          onChange={(e) =>
            onChangeFilter({ ...imageFilter, warmth: Number(e.target.value) })
          }
        />
      </div>

      <div className="slider-field">
        <div className="slider-label">
          <span>{t('media.blackLift')}</span>
          <span className="field-hint">
            {Math.round(imageFilter.blackLift * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={0.35}
          step={0.01}
          value={imageFilter.blackLift}
          onChange={(e) =>
            onChangeFilter({ ...imageFilter, blackLift: Number(e.target.value) })
          }
        />
      </div>

      <div className="slider-field">
        <span className="field-hint">{t('media.fitMode')}</span>
        <div className="fit-mode-row">
          {FIT_MODE_OPTIONS.map((mode) => (
            <button
              key={mode}
              type="button"
              className={imageFilter.fitMode === mode ? 'option-active' : ''}
              onClick={() => onChangeFilter({ ...imageFilter, fitMode: mode })}
            >
              {t(FIT_MODE_LABEL_KEYS[mode])}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
