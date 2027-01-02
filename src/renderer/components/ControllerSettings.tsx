import { useEffect, useState } from 'react';
import {
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_KEYBOARD_SHORTCUTS,
  type ControllerStyle,
  type DetectedGamepadInfo,
  type GamepadBindings,
  type GamepadSettings,
  type KeyboardShortcuts,
  type LogicalButton,
} from '../../shared/types.js';

type ControllerSettingsProps = {
  gamepad: GamepadSettings;
  shortcuts: KeyboardShortcuts;
  t: (key: string, params?: Record<string, string | number>) => string;
  onUpdateGamepad: (next: GamepadSettings) => Promise<void>;
  onUpdateShortcuts: (next: KeyboardShortcuts) => Promise<void>;
}

const PURE_MODIFIERS = new Set([
  'Control',
  'Alt',
  'Shift',
  'Meta',
  'AltGraph',
  'OS',
]);

function formatKeyboardEvent(e: KeyboardEvent): string | null {
  if (!e.key || PURE_MODIFIERS.has(e.key)) return null;
  const mods: string[] = [];
  if (e.ctrlKey) mods.push('Control');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Meta');
  let key = e.key;
  if (key === ' ') key = 'Space';
  else if (key.length === 1 && key >= 'a' && key <= 'z') key = key.toUpperCase();
  return [...mods, key].join('+');
}

function formatShortcutLabel(combo: string): string {
  return combo
    .replace(/\bControl\b/g, 'Ctrl')
    .replace(/\bArrowLeft\b/g, '←')
    .replace(/\bArrowRight\b/g, '→')
    .replace(/\bArrowUp\b/g, '↑')
    .replace(/\bArrowDown\b/g, '↓');
}

const ALL_BUTTONS: LogicalButton[] = [
  'a',
  'b',
  'x',
  'y',
  'lb',
  'rb',
  'view',
  'menu',
  'l3',
  'r3',
];

const BUTTON_LABELS: Record<ControllerStyle, Record<LogicalButton, string>> = {
  steamdeck: {
    a: 'A',
    b: 'B',
    x: 'X',
    y: 'Y',
    lb: 'L1',
    rb: 'R1',
    view: 'View',
    menu: 'Menu',
    l3: 'L3',
    r3: 'R3',
  },
  xbox: {
    a: 'A',
    b: 'B',
    x: 'X',
    y: 'Y',
    lb: 'LB',
    rb: 'RB',
    view: 'View',
    menu: 'Menu',
    l3: 'L3',
    r3: 'R3',
  },
  playstation: {
    a: '×',
    b: '○',
    x: '□',
    y: '△',
    lb: 'L1',
    rb: 'R1',
    view: 'Share',
    menu: 'Options',
    l3: 'L3',
    r3: 'R3',
  },
  nintendo: {
    a: 'A',
    b: 'B',
    x: 'Y',
    y: 'X',
    lb: 'L',
    rb: 'R',
    view: '−',
    menu: '+',
    l3: 'L3',
    r3: 'R3',
  },
};

type CaptureTarget =
  | { scope: 'ui'; action: keyof GamepadBindings['ui'] }
  | { scope: 'web'; action: keyof GamepadBindings['web'] };

function ControllerSvg({
  style,
  activeButton,
}: {
  style: ControllerStyle;
  activeButton: LogicalButton | null;
}) {
  const hi = (btn: LogicalButton) =>
    activeButton === btn ? 'var(--accent)' : 'var(--bg)';
  const stroke = (btn: LogicalButton) =>
    activeButton === btn ? 'var(--accent)' : 'var(--text-muted)';
  const labelFill = (btn: LogicalButton) =>
    activeButton === btn ? 'var(--accent-text)' : 'var(--text)';
  const labels = BUTTON_LABELS[style];

  if (style === 'steamdeck') {
    return (
      <svg viewBox="0 0 460 190" className="controller-svg" aria-hidden="true">
        {/* Body */}
        <path
          d="M42 40 H418 C438 40 450 56 446 78 L434 148 C430 166 412 172 396 164 L366 150 H94 L64 164 C48 172 30 166 26 148 L14 78 C10 56 22 40 42 40 Z"
          fill="var(--surface-hover)"
          stroke="var(--hairline)"
          strokeWidth="2"
        />
        {/* Screen */}
        <rect x="122" y="52" width="216" height="90" rx="6" fill="var(--bg)" stroke="var(--hairline)" strokeWidth="1.5" />
        {/* Bumpers L1/R1 */}
        <rect x="44" y="24" width="62" height="14" rx="5" fill={hi('lb')} stroke={stroke('lb')} strokeWidth="1.5" />
        <text x="75" y="34" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('lb')}>{labels.lb}</text>
        <rect x="354" y="24" width="62" height="14" rx="5" fill={hi('rb')} stroke={stroke('rb')} strokeWidth="1.5" />
        <text x="385" y="34" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('rb')}>{labels.rb}</text>
        {/* View / Menu */}
        <rect x="92" y="54" width="20" height="10" rx="3" fill={hi('view')} stroke={stroke('view')} strokeWidth="1.5" />
        <rect x="348" y="54" width="20" height="10" rx="3" fill={hi('menu')} stroke={stroke('menu')} strokeWidth="1.5" />
        {/* Sticks L3 / R3 */}
        <circle cx="88" cy="84" r="16" fill={hi('l3')} stroke={stroke('l3')} strokeWidth="1.5" />
        <text x="88" y="87" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('l3')}>L3</text>
        <circle cx="352" cy="84" r="16" fill={hi('r3')} stroke={stroke('r3')} strokeWidth="1.5" />
        <text x="352" y="87" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('r3')}>R3</text>
        {/* Trackpads */}
        <rect x="66" y="108" width="34" height="34" rx="4" fill="var(--bg)" stroke="var(--hairline)" strokeWidth="1.5" />
        <rect x="360" y="108" width="34" height="34" rx="4" fill="var(--bg)" stroke="var(--hairline)" strokeWidth="1.5" />
        {/* D-pad */}
        <path d="M44 74 h12 v10 h10 v12 h-10 v10 h-12 v-10 h-10 v-12 h10 z" fill="var(--bg)" stroke="var(--hairline)" strokeWidth="1.2" />
        {/* Face buttons */}
        <circle cx="404" cy="70" r="9" fill={hi('y')} stroke={stroke('y')} strokeWidth="1.5" />
        <text x="404" y="73" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('y')}>{labels.y}</text>
        <circle cx="386" cy="84" r="9" fill={hi('x')} stroke={stroke('x')} strokeWidth="1.5" />
        <text x="386" y="87" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('x')}>{labels.x}</text>
        <circle cx="422" cy="84" r="9" fill={hi('b')} stroke={stroke('b')} strokeWidth="1.5" />
        <text x="422" y="87" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('b')}>{labels.b}</text>
        <circle cx="404" cy="98" r="9" fill={hi('a')} stroke={stroke('a')} strokeWidth="1.5" />
        <text x="404" y="101" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('a')}>{labels.a}</text>
      </svg>
    );
  }

  if (style === 'playstation') {
    return (
      <svg viewBox="0 0 400 210" className="controller-svg" aria-hidden="true">
        {/* DualSense-inspired shell */}
        <path
          d="M90 48 H310 C342 48 364 80 370 124 L374 162 C376 184 356 196 338 184 L298 148 H102 L62 184 C44 196 24 184 26 162 L30 124 C36 80 58 48 90 48 Z"
          fill="var(--surface-hover)"
          stroke="var(--hairline)"
          strokeWidth="2"
        />
        {/* L1 / R1 */}
        <rect x="78" y="30" width="60" height="14" rx="5" fill={hi('lb')} stroke={stroke('lb')} strokeWidth="1.5" />
        <text x="108" y="40" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('lb')}>{labels.lb}</text>
        <rect x="262" y="30" width="60" height="14" rx="5" fill={hi('rb')} stroke={stroke('rb')} strokeWidth="1.5" />
        <text x="292" y="40" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('rb')}>{labels.rb}</text>
        {/* Touchpad */}
        <rect x="148" y="54" width="104" height="44" rx="6" fill="var(--bg)" stroke="var(--hairline)" strokeWidth="1.5" />
        {/* Share / Options */}
        <rect x="122" y="58" width="16" height="9" rx="4" fill={hi('view')} stroke={stroke('view')} strokeWidth="1.5" />
        <rect x="262" y="58" width="16" height="9" rx="4" fill={hi('menu')} stroke={stroke('menu')} strokeWidth="1.5" />
        {/* Symmetrical sticks L3 / R3 */}
        <circle cx="152" cy="126" r="19" fill={hi('l3')} stroke={stroke('l3')} strokeWidth="1.5" />
        <text x="152" y="129" textAnchor="middle" fontSize="10" fontWeight="600" fill={labelFill('l3')}>L3</text>
        <circle cx="248" cy="126" r="19" fill={hi('r3')} stroke={stroke('r3')} strokeWidth="1.5" />
        <text x="248" y="129" textAnchor="middle" fontSize="10" fontWeight="600" fill={labelFill('r3')}>R3</text>
        {/* D-pad */}
        <path d="M90 74 h14 v12 h12 v14 h-12 v12 h-14 v-12 h-12 v-14 h12 z" fill="var(--bg)" stroke="var(--hairline)" strokeWidth="1.2" />
        {/* Face buttons */}
        <circle cx="304" cy="70" r="11" fill={hi('y')} stroke={stroke('y')} strokeWidth="1.5" />
        <text x="304" y="74" textAnchor="middle" fontSize="11" fontWeight="600" fill={labelFill('y')}>{labels.y}</text>
        <circle cx="282" cy="92" r="11" fill={hi('x')} stroke={stroke('x')} strokeWidth="1.5" />
        <text x="282" y="96" textAnchor="middle" fontSize="11" fontWeight="600" fill={labelFill('x')}>{labels.x}</text>
        <circle cx="326" cy="92" r="11" fill={hi('b')} stroke={stroke('b')} strokeWidth="1.5" />
        <text x="326" y="96" textAnchor="middle" fontSize="11" fontWeight="600" fill={labelFill('b')}>{labels.b}</text>
        <circle cx="304" cy="114" r="11" fill={hi('a')} stroke={stroke('a')} strokeWidth="1.5" />
        <text x="304" y="118" textAnchor="middle" fontSize="12" fontWeight="600" fill={labelFill('a')}>{labels.a}</text>
      </svg>
    );
  }

  // Xbox & Nintendo Switch Pro (asymmetric sticks)
  return (
    <svg viewBox="0 0 400 210" className="controller-svg" aria-hidden="true">
      <path
        d="M86 46 H314 C346 46 368 82 374 130 L376 164 C378 186 356 196 336 182 L292 146 H108 L64 182 C44 196 22 186 24 164 L26 130 C32 82 54 46 86 46 Z"
        fill="var(--surface-hover)"
        stroke="var(--hairline)"
        strokeWidth="2"
      />
      {/* Bumpers */}
      <rect x="76" y="28" width="64" height="14" rx="5" fill={hi('lb')} stroke={stroke('lb')} strokeWidth="1.5" />
      <text x="108" y="38" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('lb')}>{labels.lb}</text>
      <rect x="260" y="28" width="64" height="14" rx="5" fill={hi('rb')} stroke={stroke('rb')} strokeWidth="1.5" />
      <text x="292" y="38" textAnchor="middle" fontSize="9" fontWeight="600" fill={labelFill('rb')}>{labels.rb}</text>
      {/* View / Menu */}
      <circle cx="174" cy="84" r="9" fill={hi('view')} stroke={stroke('view')} strokeWidth="1.5" />
      <text x="174" y="87" textAnchor="middle" fontSize="8" fontWeight="600" fill={labelFill('view')}>{style === 'nintendo' ? '−' : '⧉'}</text>
      <circle cx="226" cy="84" r="9" fill={hi('menu')} stroke={stroke('menu')} strokeWidth="1.5" />
      <text x="226" y="87" textAnchor="middle" fontSize="8" fontWeight="600" fill={labelFill('menu')}>{style === 'nintendo' ? '+' : '≡'}</text>
      {/* Asymmetric sticks L3 / R3 */}
      <circle cx="106" cy="86" r="19" fill={hi('l3')} stroke={stroke('l3')} strokeWidth="1.5" />
      <text x="106" y="89" textAnchor="middle" fontSize="10" fontWeight="600" fill={labelFill('l3')}>L3</text>
      <circle cx="248" cy="126" r="19" fill={hi('r3')} stroke={stroke('r3')} strokeWidth="1.5" />
      <text x="248" y="129" textAnchor="middle" fontSize="10" fontWeight="600" fill={labelFill('r3')}>R3</text>
      {/* D-pad */}
      <path d="M140 112 h12 v11 h11 v12 h-11 v11 h-12 v-11 h-11 v-12 h11 z" fill="var(--bg)" stroke="var(--hairline)" strokeWidth="1.2" />
      {/* Face buttons */}
      <circle cx="300" cy="64" r="11" fill={hi('y')} stroke={stroke('y')} strokeWidth="1.5" />
      <text x="300" y="68" textAnchor="middle" fontSize="10" fontWeight="600" fill={labelFill('y')}>{labels.y}</text>
      <circle cx="278" cy="86" r="11" fill={hi('x')} stroke={stroke('x')} strokeWidth="1.5" />
      <text x="278" y="90" textAnchor="middle" fontSize="10" fontWeight="600" fill={labelFill('x')}>{labels.x}</text>
      <circle cx="322" cy="86" r="11" fill={hi('b')} stroke={stroke('b')} strokeWidth="1.5" />
      <text x="322" y="90" textAnchor="middle" fontSize="10" fontWeight="600" fill={labelFill('b')}>{labels.b}</text>
      <circle cx="300" cy="108" r="11" fill={hi('a')} stroke={stroke('a')} strokeWidth="1.5" />
      <text x="300" y="112" textAnchor="middle" fontSize="10" fontWeight="600" fill={labelFill('a')}>{labels.a}</text>
    </svg>
  );
}

export default function ControllerSettings({
  gamepad,
  shortcuts,
  t,
  onUpdateGamepad,
  onUpdateShortcuts,
}: ControllerSettingsProps) {
  const [detected, setDetected] = useState<DetectedGamepadInfo>({
    connected: false,
    style: 'xbox',
    name: null,
  });
  const [styleOverride, setStyleOverride] = useState<ControllerStyle | 'auto'>('auto');
  const [pressedBtn, setPressedBtn] = useState<LogicalButton | null>(null);
  const [hoveredBtn, setHoveredBtn] = useState<LogicalButton | null>(null);
  const [capturing, setCapturing] = useState<CaptureTarget | null>(null);
  const [capturingKey, setCapturingKey] = useState<keyof KeyboardShortcuts | null>(null);

  const activeStyle: ControllerStyle =
    styleOverride === 'auto' ? detected.style : styleOverride;
  const labels = BUTTON_LABELS[activeStyle];

  const assignButton = async (target: CaptureTarget, nextBtn: LogicalButton) => {
    const bindings: GamepadBindings = {
      ui: { ...gamepad.bindings.ui },
      web: { ...gamepad.bindings.web },
    };

    if (target.scope === 'ui') {
      const prevBtn = bindings.ui[target.action];
      for (const k of Object.keys(bindings.ui) as Array<keyof GamepadBindings['ui']>) {
        if (k !== target.action && bindings.ui[k] === nextBtn) {
          bindings.ui[k] = prevBtn;
        }
      }
      bindings.ui[target.action] = nextBtn;
    } else {
      const prevBtn = bindings.web[target.action];
      for (const k of Object.keys(bindings.web) as Array<keyof GamepadBindings['web']>) {
        if (k !== target.action && bindings.web[k] === nextBtn) {
          bindings.web[k] = prevBtn;
        }
      }
      bindings.web[target.action] = nextBtn;
    }

    await onUpdateGamepad({ ...gamepad, bindings });
  };

  useEffect(() => {
    let mounted = true;
    void window.genetta.getGamepadInfo().then((info) => {
      if (mounted) setDetected(info);
    });

    const off = window.genetta.onGamepadLogicalButton(({ button, info }) => {
      setDetected(info);
      setPressedBtn(button);
      window.setTimeout(() => {
        setPressedBtn((curr) => (curr === button ? null : curr));
      }, 280);
    });

    return () => {
      mounted = false;
      off();
      void window.genetta.setGamepadCapture(false);
      void window.genetta.setKeyboardCapture(false);
    };
  }, []);

  useEffect(() => {
    void window.genetta.setGamepadCapture(Boolean(capturing));
    if (!capturing) return;

    const off = window.genetta.onGamepadLogicalButton(({ button }) => {
      const target = capturing;
      setCapturing(null);
      void assignButton(target, button);
    });
    return () => off();
  }, [capturing, gamepad]);

  useEffect(() => {
    void window.genetta.setKeyboardCapture(Boolean(capturingKey));
    if (!capturingKey) return;

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setCapturingKey(null);
        return;
      }
      const combo = formatKeyboardEvent(e);
      if (!combo) return;

      const target = capturingKey;
      const prevCombo = shortcuts[target];
      const next: KeyboardShortcuts = { ...shortcuts };
      for (const k of Object.keys(next) as Array<keyof KeyboardShortcuts>) {
        if (k !== target && next[k] === combo) {
          next[k] = prevCombo;
        }
      }
      next[target] = combo;
      setCapturingKey(null);
      void onUpdateShortcuts(next);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturingKey, shortcuts, onUpdateShortcuts]);

  const highlightBtn: LogicalButton | null = pressedBtn ?? hoveredBtn;

  const uiRows: Array<{ action: keyof GamepadBindings['ui']; labelKey: string }> = [
    { action: 'confirm', labelKey: 'controls.uiConfirm' },
    { action: 'back', labelKey: 'controls.uiBack' },
    { action: 'menu', labelKey: 'controls.uiMenu' },
  ];

  const webRows: Array<{ action: keyof GamepadBindings['web']; labelKey: string }> = [
    { action: 'click', labelKey: 'controls.webClick' },
    { action: 'back', labelKey: 'controls.webBack' },
    { action: 'playPause', labelKey: 'controls.webPlayPause' },
    { action: 'togglePanel', labelKey: 'controls.webPanel' },
    { action: 'prevTab', labelKey: 'controls.webPrevTab' },
    { action: 'nextTab', labelKey: 'controls.webNextTab' },
    { action: 'fullscreen', labelKey: 'controls.webFullscreen' },
    { action: 'togglePip', labelKey: 'controls.webPip' },
    { action: 'home', labelKey: 'controls.webHome' },
  ];

  const keyboardRows: Array<{ action: keyof KeyboardShortcuts; labelKey: string }> = [
    { action: 'fullscreen', labelKey: 'controls.kbdFullscreen' },
    { action: 'togglePanel', labelKey: 'controls.kbdPanel' },
    { action: 'togglePip', labelKey: 'controls.kbdPip' },
    { action: 'playPause', labelKey: 'controls.kbdPlayPause' },
    { action: 'home', labelKey: 'controls.kbdHome' },
    { action: 'prevTab', labelKey: 'controls.kbdPrevTab' },
    { action: 'nextTab', labelKey: 'controls.kbdNextTab' },
    { action: 'settings', labelKey: 'controls.kbdSettings' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="setting-row">
        <div className="setting-row-label">
          <span>
            {detected.connected
              ? detected.name ?? t('controls.connected')
              : t('controls.notConnected')}
          </span>
          <span className="field-hint">{t('controls.previewHint')}</span>
        </div>
        <select
          aria-label={t('controls.styleAuto')}
          value={styleOverride}
          onChange={(e) => setStyleOverride(e.target.value as ControllerStyle | 'auto')}
        >
          <option value="auto">{t('controls.styleAuto')}</option>
          <option value="steamdeck">Steam Deck</option>
          <option value="xbox">Xbox</option>
          <option value="playstation">PlayStation</option>
          <option value="nintendo">Nintendo Switch</option>
        </select>
      </div>

      <div className="controller-preview">
        <ControllerSvg style={activeStyle} activeButton={highlightBtn} />
        {activeStyle === 'steamdeck' && (
          <p className="field-hint" style={{ margin: 0, textAlign: 'center' }}>
            {t('controls.steamDeckPaddlesNote')}
          </p>
        )}
      </div>

      <div className="setting-row">
        <label htmlFor="ctrl-cursor-speed">
          {t('controls.cursorSpeed')} ({gamepad.cursorSpeed.toFixed(1)}×)
        </label>
        <input
          id="ctrl-cursor-speed"
          type="range"
          style={{ width: '190px' }}
          min={0.5}
          max={2}
          step={0.1}
          value={gamepad.cursorSpeed}
          onChange={(e) => {
            void onUpdateGamepad({
              ...gamepad,
              cursorSpeed: Number(e.target.value),
            });
          }}
        />
      </div>

      <section className="setting-section" style={{ marginTop: 0 }}>
        <span className="section-title">{t('controls.sectionUi')}</span>
        {uiRows.map(({ action, labelKey }) => {
          const bound = gamepad.bindings.ui[action];
          const isCap = capturing?.scope === 'ui' && capturing.action === action;
          return (
            <div
              key={action}
              className="binding-row"
              onMouseEnter={() => setHoveredBtn(bound)}
              onMouseLeave={() => setHoveredBtn(null)}
            >
              <span>{t(labelKey)}</span>
              <div className="row-inline">
                <button
                  type="button"
                  className={`binding-btn ${isCap ? 'primary' : ''}`}
                  onClick={() =>
                    setCapturing(isCap ? null : { scope: 'ui', action })
                  }
                >
                  {isCap ? t('controls.pressButton') : labels[bound]}
                </button>
                <select
                  aria-label={t(labelKey)}
                  style={{ width: 'auto', minWidth: '92px' }}
                  value={bound}
                  onChange={(e) => {
                    void assignButton(
                      { scope: 'ui', action },
                      e.target.value as LogicalButton,
                    );
                  }}
                >
                  {ALL_BUTTONS.map((btn) => (
                    <option key={btn} value={btn}>
                      {labels[btn]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </section>

      <section className="setting-section" style={{ marginTop: 0 }}>
        <span className="section-title">{t('controls.sectionWeb')}</span>
        {webRows.map(({ action, labelKey }) => {
          const bound = gamepad.bindings.web[action];
          const isCap = capturing?.scope === 'web' && capturing.action === action;
          return (
            <div
              key={action}
              className="binding-row"
              onMouseEnter={() => setHoveredBtn(bound)}
              onMouseLeave={() => setHoveredBtn(null)}
            >
              <span>{t(labelKey)}</span>
              <div className="row-inline">
                <button
                  type="button"
                  className={`binding-btn ${isCap ? 'primary' : ''}`}
                  onClick={() =>
                    setCapturing(isCap ? null : { scope: 'web', action })
                  }
                >
                  {isCap ? t('controls.pressButton') : labels[bound]}
                </button>
                <select
                  aria-label={t(labelKey)}
                  style={{ width: 'auto', minWidth: '92px' }}
                  value={bound}
                  onChange={(e) => {
                    void assignButton(
                      { scope: 'web', action },
                      e.target.value as LogicalButton,
                    );
                  }}
                >
                  {ALL_BUTTONS.map((btn) => (
                    <option key={btn} value={btn}>
                      {labels[btn]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </section>

      <section className="setting-section" style={{ marginTop: 0 }}>
        <span className="section-title">{t('controls.sectionKeyboard')}</span>
        <span className="field-hint">{t('controls.kbdHint')}</span>
        {keyboardRows.map(({ action, labelKey }) => {
          const isCap = capturingKey === action;
          return (
            <div key={action} className="binding-row">
              <span>{t(labelKey)}</span>
              <button
                type="button"
                className={`binding-btn kbd-btn ${isCap ? 'primary' : ''}`}
                onClick={() => {
                  setCapturing(null);
                  setCapturingKey(isCap ? null : action);
                }}
              >
                {isCap
                  ? t('controls.pressKeys')
                  : formatShortcutLabel(shortcuts[action])}
              </button>
            </div>
          );
        })}
      </section>

      <div className="actions-row" style={{ justifyContent: 'flex-start' }}>
        <button
          type="button"
          onClick={() => {
            setCapturing(null);
            setCapturingKey(null);
            void onUpdateGamepad({
              cursorSpeed: 1,
              bindings: {
                ui: { ...DEFAULT_GAMEPAD_BINDINGS.ui },
                web: { ...DEFAULT_GAMEPAD_BINDINGS.web },
              },
            });
            void onUpdateShortcuts({ ...DEFAULT_KEYBOARD_SHORTCUTS });
          }}
        >
          {t('controls.reset')}
        </button>
      </div>
    </div>
  );
}
