import type { MultiViewLayout, WebStatePayload } from '../../shared/types.js';

interface MultiViewPanelProps {
  webState: WebStatePayload;
  t: (key: string, params?: Record<string, string | number>) => string;
  onSetLayout: (layout: MultiViewLayout) => void;
  onAssignSlot: (slotIndex: number, tabId: string) => void;
  onSwapSlots: (a: number, b: number) => void;
  onSoloAudio: (targetTabId?: string) => void;
  onUnmuteAll: () => void;
  onToggleMute: (tabId: string) => void;
  onNewTab: () => void;
  onStyleChange: (patch: { backgroundColor?: string; gap?: number }) => void;
  onClose: () => void;
}

const PRESET_COLORS = [
  '#000000',
  '#10131A',
  '#1C2230',
  '#0B1628',
  '#1A1412',
  '#ECEAEF',
];

const GAP_OPTIONS = [0, 6, 12];

const LAYOUT_OPTIONS: ReadonlyArray<{ id: MultiViewLayout; labelKey: string }> = [
  { id: 'single', labelKey: 'multiview.layoutSingle' },
  { id: 'split-h', labelKey: 'multiview.layoutSplitH' },
  { id: 'split-h-16x9', labelKey: 'multiview.layoutSplitH169' },
  { id: 'split-v', labelKey: 'multiview.layoutSplitV' },
  { id: 'focus-side', labelKey: 'multiview.layoutFocusSide' },
  { id: 'quad', labelKey: 'multiview.layoutQuad' },
];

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
    case 'split-v':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="32" height="8" rx="1.5" fill="currentColor" fillOpacity="0.16" />
          <rect x="2" y="12" width="32" height="8" rx="1.5" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
    case 'focus-side':
      return (
        <svg viewBox="0 0 36 22" width="36" height="22" fill="none" stroke={stroke} strokeWidth="1.5" aria-hidden="true">
          <rect x="2" y="2" width="21" height="18" rx="1.5" fill="currentColor" fillOpacity="0.2" />
          <rect x="25" y="2" width="9" height="8" rx="1.5" fill="currentColor" fillOpacity="0.14" />
          <rect x="25" y="12" width="9" height="8" rx="1.5" fill="currentColor" fillOpacity="0.14" />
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

export function MultiViewPanel({
  webState,
  t,
  onSetLayout,
  onAssignSlot,
  onSwapSlots,
  onSoloAudio,
  onUnmuteAll,
  onToggleMute,
  onNewTab,
  onStyleChange,
  onClose,
}: MultiViewPanelProps) {
  const { multiView, tabs, activeTabId, maxTabs } = webState;
  const needMoreTabs = tabs.length < 2;

  return (
    <aside
      className={`media-panel ${webState.isFullscreen || !webState.barVisible ? 'fullscreen' : ''}`}
      aria-label={t('multiview.title')}
    >
      <div className="media-panel-header">
        <strong>{t('multiview.title')}</strong>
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

      {/* Layouts */}
      <section className="media-section">
        <span className="section-title">{t('multiview.layouts')}</span>
        <div className="multiview-layout-grid">
          {LAYOUT_OPTIONS.map((opt) => {
            const active = multiView.layout === opt.id;
            const disabled = opt.id !== 'single' && needMoreTabs;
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
                  value={slot.tabId ?? ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      onAssignSlot(idx, e.target.value);
                    }
                  }}
                >
                  {!slot.tabId && <option value="">{t('multiview.slotEmpty')}</option>}
                  {tabs.map((tab) => (
                    <option key={tab.id} value={tab.id}>
                      {tab.title}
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

        <label className="multiview-color-row">
          <span className="field-hint">{t('multiview.customColor')}</span>
          <div className="row-inline">
            <input
              type="color"
              className="multiview-color-input"
              value={multiView.backgroundColor}
              onChange={(e) =>
                onStyleChange({ backgroundColor: e.target.value.toUpperCase() })
              }
            />
            <code className="field-hint">{multiView.backgroundColor.toUpperCase()}</code>
          </div>
        </label>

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
    </aside>
  );
}
