import { useEffect, useState } from 'react';
import type {
  MultiViewLayout,
  MultiViewOverlayCorner,
  MultiViewOverlaySize,
  WebStatePayload,
} from '../../shared/types.js';

type MultiViewPanelProps = {
  webState: WebStatePayload;
  gamepadConnected: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
  onSetLayout: (layout: MultiViewLayout) => void;
  onAssignSlot: (slotIndex: number, tabId: string) => void;
  onSwapSlots: (a: number, b: number) => void;
  onSoloAudio: (targetTabId?: string) => void;
  onUnmuteAll: () => void;
  onToggleMute: (tabId: string) => void;
  onNewTab: () => void;
  onStyleChange: (patch: {
    backgroundColor?: string;
    gap?: number;
    overlayCorner?: MultiViewOverlayCorner;
    overlaySize?: MultiViewOverlaySize;
  }) => void;
  onSavePreset: (name: string) => Promise<boolean>;
  onClose: () => void;
  highlighted?: boolean;
}

const PRESET_COLORS = [
  '#000000',
  '#10131A',
  '#1C2230',
  '#2B2F3A',
  '#0B1628',
  '#0E1F1A',
  '#240E17',
  '#1A1412',
  '#1B1429',
  '#3F4552',
  '#D8D4CC',
  '#ECEAEF',
];

const GAP_OPTIONS = [0, 6, 12];

const LAYOUT_OPTIONS: ReadonlyArray<{ id: MultiViewLayout; labelKey: string }> = [
  { id: 'single', labelKey: 'multiview.layoutSingle' },
  { id: 'split-h', labelKey: 'multiview.layoutSplitH' },
  { id: 'split-h-16x9', labelKey: 'multiview.layoutSplitH169' },
  { id: 'split-v', labelKey: 'multiview.layoutSplitV' },
  { id: 'split-h-70-30', labelKey: 'multiview.layoutSplitH7030' },
  { id: 'split-h-30-70', labelKey: 'multiview.layoutSplitH3070' },
  { id: 'split-h-16x9-70-30', labelKey: 'multiview.layoutSplitH1697030' },
  { id: 'split-h-16x9-30-70', labelKey: 'multiview.layoutSplitH1693070' },
  { id: 'split-v-70-30', labelKey: 'multiview.layoutSplitV7030' },
  { id: 'triple-cols', labelKey: 'multiview.layoutTripleCols' },
  { id: 'triple-16x9', labelKey: 'multiview.layoutTriple169' },
  { id: 'focus-side', labelKey: 'multiview.layoutFocusSide' },
  { id: 'focus-bottom', labelKey: 'multiview.layoutFocusBottom' },
  { id: 'quad', labelKey: 'multiview.layoutQuad' },
  { id: 'pip-overlay', labelKey: 'multiview.layoutPipOverlay' },
  { id: 'pip-overlay-2', labelKey: 'multiview.layoutPipOverlay2' },
];

const OVERLAY_CORNERS: ReadonlyArray<{
  id: MultiViewOverlayCorner;
  arrow: string;
  labelKey: string;
}> = [
  { id: 'top-left', arrow: '↖', labelKey: 'multiview.cornerTopLeft' },
  { id: 'top-right', arrow: '↗', labelKey: 'multiview.cornerTopRight' },
  { id: 'bottom-left', arrow: '↙', labelKey: 'multiview.cornerBottomLeft' },
  { id: 'bottom-right', arrow: '↘', labelKey: 'multiview.cornerBottomRight' },
];

const OVERLAY_SIZES: ReadonlyArray<{
  id: MultiViewOverlaySize;
  labelKey: string;
}> = [
  { id: 'small', labelKey: 'multiview.sizeSmall' },
  { id: 'medium', labelKey: 'multiview.sizeMedium' },
  { id: 'large', labelKey: 'multiview.sizeLarge' },
];

function truncateOptionLabel(text: string, maxLen = 30): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1).trimEnd()}…`;
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : '000000';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const ll = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function LayoutIcon({ layout }: { layout: MultiViewLayout }) {
  const stroke = 'currentColor';
  switch (layout) {
    case 'single':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="32" height="18" rx="2" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
    case 'split-h':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="15" height="18" rx="1.5" fill="currentColor" fillOpacity="0.16" />
          <rect x="19" y="2" width="15" height="18" rx="1.5" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
    case 'split-h-16x9':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="1" y="1" width="34" height="20" rx="2" strokeOpacity="0.35" />
          <rect x="3" y="6.5" width="14" height="9" rx="1" fill="currentColor" fillOpacity="0.22" />
          <rect x="19" y="6.5" width="14" height="9" rx="1" fill="currentColor" fillOpacity="0.22" />
        </svg>
      );
    case 'split-h-70-30':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="22" height="18" rx="1.5" fill="currentColor" fillOpacity="0.22" />
          <rect x="26" y="2" width="8" height="18" rx="1.5" fill="currentColor" fillOpacity="0.12" />
        </svg>
      );
    case 'split-h-30-70':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="8" height="18" rx="1.5" fill="currentColor" fillOpacity="0.12" />
          <rect x="12" y="2" width="22" height="18" rx="1.5" fill="currentColor" fillOpacity="0.22" />
        </svg>
      );
    case 'split-h-16x9-70-30':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="1" y="1" width="34" height="20" rx="2" strokeOpacity="0.35" />
          <rect x="3" y="5" width="20" height="12" rx="1" fill="currentColor" fillOpacity="0.22" />
          <rect x="25" y="8" width="8" height="6" rx="1" fill="currentColor" fillOpacity="0.14" />
        </svg>
      );
    case 'split-h-16x9-30-70':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="1" y="1" width="34" height="20" rx="2" strokeOpacity="0.35" />
          <rect x="3" y="8" width="8" height="6" rx="1" fill="currentColor" fillOpacity="0.14" />
          <rect x="13" y="5" width="20" height="12" rx="1" fill="currentColor" fillOpacity="0.22" />
        </svg>
      );
    case 'triple-cols':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="9.3" height="18" rx="1.2" fill="currentColor" fillOpacity="0.16" />
          <rect x="13.3" y="2" width="9.3" height="18" rx="1.2" fill="currentColor" fillOpacity="0.16" />
          <rect x="24.6" y="2" width="9.3" height="18" rx="1.2" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
    case 'triple-16x9':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="1" y="1" width="34" height="20" rx="2" strokeOpacity="0.35" />
          <rect x="11" y="3" width="14" height="7" rx="1" fill="currentColor" fillOpacity="0.22" />
          <rect x="3" y="12" width="14" height="7" rx="1" fill="currentColor" fillOpacity="0.16" />
          <rect x="19" y="12" width="14" height="7" rx="1" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
    case 'split-v':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="32" height="8" rx="1.5" fill="currentColor" fillOpacity="0.16" />
          <rect x="2" y="12" width="32" height="8" rx="1.5" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
    case 'split-v-70-30':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="32" height="12" rx="1.5" fill="currentColor" fillOpacity="0.22" />
          <rect x="2" y="16" width="32" height="4" rx="1" fill="currentColor" fillOpacity="0.12" />
        </svg>
      );
    case 'focus-side':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="21" height="18" rx="1.5" fill="currentColor" fillOpacity="0.22" />
          <rect x="25" y="2" width="9" height="8" rx="1.5" fill="currentColor" fillOpacity="0.14" />
          <rect x="25" y="12" width="9" height="8" rx="1.5" fill="currentColor" fillOpacity="0.14" />
        </svg>
      );
    case 'focus-bottom':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="32" height="11" rx="1.5" fill="currentColor" fillOpacity="0.22" />
          <rect x="2" y="15" width="15" height="5" rx="1" fill="currentColor" fillOpacity="0.14" />
          <rect x="19" y="15" width="15" height="5" rx="1" fill="currentColor" fillOpacity="0.14" />
        </svg>
      );
    case 'pip-overlay':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="32" height="18" rx="2" fill="currentColor" fillOpacity="0.12" />
          <rect x="20" y="10.5" width="12" height="7.5" rx="1" fill="currentColor" fillOpacity="0.38" />
        </svg>
      );
    case 'pip-overlay-2':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="32" height="18" rx="2" fill="currentColor" fillOpacity="0.12" />
          <rect x="21" y="4" width="11" height="6" rx="1" fill="currentColor" fillOpacity="0.38" />
          <rect x="21" y="12" width="11" height="6" rx="1" fill="currentColor" fillOpacity="0.38" />
        </svg>
      );
    case 'quad':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="15" height="8" rx="1.5" fill="currentColor" fillOpacity="0.16" />
          <rect x="19" y="2" width="15" height="8" rx="1.5" fill="currentColor" fillOpacity="0.16" />
          <rect x="2" y="12" width="15" height="8" rx="1.5" fill="currentColor" fillOpacity="0.16" />
          <rect x="19" y="12" width="15" height="8" rx="1.5" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
  }
}

export default function MultiViewPanel({
  webState,
  gamepadConnected,
  t,
  onSetLayout,
  onAssignSlot,
  onSwapSlots,
  onSoloAudio,
  onUnmuteAll,
  onToggleMute,
  onNewTab,
  onStyleChange,
  onSavePreset,
  onClose,
  highlighted = false,
}: MultiViewPanelProps) {
  const { multiView, tabs, activeTabId, maxTabs } = webState;
  const needMoreTabs = tabs.length < 2;
  const [customColorOpen, setCustomColorOpen] = useState(false);
  const [savingSceneOpen, setSavingSceneOpen] = useState(false);
  const [sceneName, setSceneName] = useState('');
  const [sceneBusy, setSceneBusy] = useState(false);
  const [hsl, setHsl] = useState(() => hexToHsl(multiView.backgroundColor));

  useEffect(() => {
    const currentFromHsl = hslToHex(hsl.h, hsl.s, hsl.l);
    if (currentFromHsl !== multiView.backgroundColor.toUpperCase()) {
      setHsl(hexToHsl(multiView.backgroundColor));
    }
    // Sync only when external color prop changes (e.g. clicking a preset swatch).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multiView.backgroundColor]);

  const updateHsl = (key: 'h' | 's' | 'l', val: number) => {
    const next = { ...hsl, [key]: val };
    setHsl(next);
    onStyleChange({ backgroundColor: hslToHex(next.h, next.s, next.l) });
  };

  return (
    <aside
      className={`media-panel ${webState.isFullscreen || !webState.barVisible ? 'fullscreen' : ''} ${highlighted ? 'tour-highlight' : ''}`}
      aria-label={t('multiview.title')}
    >
      <div className="media-panel-header">
        <strong>{t('multiview.title')}</strong>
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

      {/* Layouts */}
      <section className="media-section">
        <span className="section-title">{t('multiview.layouts')}</span>
        <div className="multiview-layout-grid">
          {LAYOUT_OPTIONS.map((opt) => {
            const active = multiView.layout === opt.id;
            const disabled =
              (opt.id !== 'single' && needMoreTabs) ||
              (opt.id === 'pip-overlay-2' && tabs.length < 3);
            return (
              <button
                key={opt.id}
                type="button"
                disabled={disabled}
                className={`multiview-layout-btn ${active ? 'option-active' : ''}`}
                onClick={() => onSetLayout(opt.id)}
              >
                <LayoutIcon layout={opt.id} />
                <span>{t(opt.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {(multiView.layout === 'pip-overlay' || multiView.layout === 'pip-overlay-2') && (
        <section className="media-section">
          <span className="section-title">{t('multiview.overlayTitle')}</span>

          <div className="slider-field">
            <span className="field-hint">{t('multiview.overlayCorner')}</span>
            <div className="multiview-corner-grid">
              {OVERLAY_CORNERS.map((c) => {
                const active = multiView.overlayCorner === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={active ? 'option-active' : ''}
                    onClick={() => onStyleChange({ overlayCorner: c.id })}
                  >
                    {c.arrow} {t(c.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="slider-field">
            <span className="field-hint">{t('multiview.overlaySize')}</span>
            <div className="speed-row">
              {OVERLAY_SIZES.map((s) => {
                const active = multiView.overlaySize === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={active ? 'option-active' : ''}
                    onClick={() => onStyleChange({ overlaySize: s.id })}
                  >
                    {t(s.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Audio & Slots */}
      <section className="media-section">
        <span className="section-title">{t('multiview.slotsTitle')}</span>

        {needMoreTabs && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span className="field-hint">{t('multiview.needMoreTabs')}</span>
            {tabs.length < maxTabs && (
              <button type="button" className="primary" onClick={onNewTab}>
                + {t('tabs.newTab')}
              </button>
            )}
          </div>
        )}

        <div className="row-inline">
          <button
            type="button"
            className="primary"
            style={{ flex: 1 }}
            disabled={tabs.length === 0}
            onClick={() => onSoloAudio()}
          >
            {t('multiview.soloAudio')}
          </button>
          <button
            type="button"
            disabled={tabs.length === 0}
            onClick={onUnmuteAll}
          >
            {t('multiview.unmuteAll')}
          </button>
        </div>

        {multiView.layout !== 'single' &&
          multiView.slots.map((slot, idx) => {
            const slotTab = slot.tabId
              ? tabs.find((x) => x.id === slot.tabId) ?? null
              : null;
            const isActive = Boolean(slot.tabId && slot.tabId === activeTabId);
            return (
              <div key={slot.slotIndex} className="multiview-slot-card">
                <div className="slider-label">
                  <span className="field-hint">
                    {isActive ? '● ' : ''}
                    {t('multiview.slotLabel', { num: idx + 1 })}
                  </span>
                  {slotTab && (
                    <div className="row-inline">
                      <button
                        type="button"
                        className="icon-btn"
                        title={slotTab.isMuted ? t('audio.unmute') : t('audio.mute')}
                        aria-label={slotTab.isMuted ? t('audio.unmute') : t('audio.mute')}
                        onClick={() => onToggleMute(slotTab.id)}
                      >
                        {slotTab.isMuted ? '🔇' : '🔊'}
                      </button>
                      {idx > 0 && (
                        <button
                          type="button"
                          className="icon-btn"
                          title={t('multiview.swapMain')}
                          aria-label={t('multiview.swapMain')}
                          onClick={() => onSwapSlots(0, idx)}
                        >
                          ⇄
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <select
                  aria-label={t('multiview.slotLabel', { num: idx + 1 })}
                  title={slotTab?.title ?? ''}
                  value={slot.tabId ?? ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      onAssignSlot(idx, e.target.value);
                    }
                  }}
                >
                  {!slot.tabId && <option value="">{t('multiview.slotEmpty')}</option>}
                  {tabs.map((tab) => (
                    <option key={tab.id} value={tab.id} title={tab.title}>
                      {truncateOptionLabel(tab.title)}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
      </section>

      {/* Background color & spacing */}
      <section className="media-section">
        <span className="section-title">{t('multiview.backgroundTitle')}</span>

        <div className="multiview-swatches">
          {PRESET_COLORS.map((hex) => {
            const active =
              multiView.backgroundColor.toUpperCase() === hex.toUpperCase();
            return (
              <button
                key={hex}
                type="button"
                className={`multiview-swatch ${active ? 'active' : ''}`}
                style={{ backgroundColor: hex }}
                title={hex}
                aria-label={hex}
                onClick={() => onStyleChange({ backgroundColor: hex })}
              />
            );
          })}
        </div>

        <button
          type="button"
          className={`multiview-color-toggle ${customColorOpen ? 'option-active' : ''}`}
          onClick={() => setCustomColorOpen((v) => !v)}
        >
          <span className="row-inline">
            <span
              className="color-preview-dot"
              style={{ backgroundColor: multiView.backgroundColor }}
            />
            <span>{t('multiview.customColor')}</span>
          </span>
          <code className="field-hint">{multiView.backgroundColor.toUpperCase()}</code>
        </button>

        {customColorOpen && (
          <div className="multiview-hsl-box">
            <div className="slider-field">
              <div className="slider-label">
                <span className="field-hint">{t('multiview.hue')}</span>
                <span className="field-hint">{hsl.h}°</span>
              </div>
              <input
                type="range"
                className="hsl-slider"
                min={0}
                max={360}
                step={1}
                value={hsl.h}
                style={{
                  background:
                    'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)',
                }}
                onChange={(e) => updateHsl('h', Number(e.target.value))}
              />
            </div>

            <div className="slider-field">
              <div className="slider-label">
                <span className="field-hint">{t('multiview.saturation')}</span>
                <span className="field-hint">{hsl.s}%</span>
              </div>
              <input
                type="range"
                className="hsl-slider"
                min={0}
                max={100}
                step={1}
                value={hsl.s}
                style={{
                  background: `linear-gradient(to right, hsl(${hsl.h}, 0%, ${hsl.l}%), hsl(${hsl.h}, 100%, ${hsl.l}%))`,
                }}
                onChange={(e) => updateHsl('s', Number(e.target.value))}
              />
            </div>

            <div className="slider-field">
              <div className="slider-label">
                <span className="field-hint">{t('multiview.lightness')}</span>
                <span className="field-hint">{hsl.l}%</span>
              </div>
              <input
                type="range"
                className="hsl-slider"
                min={0}
                max={100}
                step={1}
                value={hsl.l}
                style={{
                  background: `linear-gradient(to right, #000, hsl(${hsl.h}, ${hsl.s}%, 50%), #fff)`,
                }}
                onChange={(e) => updateHsl('l', Number(e.target.value))}
              />
            </div>
          </div>
        )}

        <div className="slider-field">
          <span className="field-hint">{t('multiview.gapLabel')}</span>
          <div className="speed-row">
            {GAP_OPTIONS.map((g) => (
              <button
                key={g}
                type="button"
                className={multiView.gap === g ? 'option-active' : ''}
                onClick={() => onStyleChange({ gap: g })}
              >
                {g} px
              </button>
            ))}
          </div>
        </div>
      </section>

      {multiView.layout !== 'single' && !webState.isIncognito && (
        <section className="media-section">
          {!savingSceneOpen ? (
            <button
              type="button"
              disabled={needMoreTabs}
              onClick={() => {
                setSceneName('');
                setSavingSceneOpen(true);
              }}
            >
              + {t('multiview.saveScene')}
            </button>
          ) : (
            <form
              style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = sceneName.trim();
                if (!trimmed || sceneBusy) return;
                setSceneBusy(true);
                void onSavePreset(trimmed)
                  .then((ok) => {
                    if (ok) {
                      setSceneName('');
                      setSavingSceneOpen(false);
                    }
                  })
                  .finally(() => setSceneBusy(false));
              }}
            >
              <input
                type="text"
                autoFocus
                maxLength={40}
                value={sceneName}
                onChange={(e) => setSceneName(e.target.value)}
                placeholder={t('multiview.sceneNamePlaceholder')}
                aria-label={t('multiview.sceneNamePlaceholder')}
              />
              <div className="row-inline">
                <button
                  type="submit"
                  className="primary"
                  style={{ flex: 1 }}
                  disabled={!sceneName.trim() || sceneBusy}
                >
                  {t('common.save')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSceneName('');
                    setSavingSceneOpen(false);
                  }}
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </aside>
  );
}
