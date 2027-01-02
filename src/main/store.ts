import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  ACCENT_PRESETS,
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_IMAGE_FILTER,
  DEFAULT_KEYBOARD_SHORTCUTS,
  MAX_TABS_OPTIONS,
  PROFILE_AVATAR_COLORS,
  PROFILE_AVATAR_ICONS,
  type AccentPreset,
  type AppSettings,
  type ContinueWatchingItem,
  type CreateProfileInput,
  type GamepadBindings,
  type GamepadSettings,
  type HomeLayoutMode,
  type ImageFilterProfile,
  type KeyboardShortcuts,
  type LocaleCode,
  type LogicalButton,
  type MaxTabsOption,
  type MultiViewLayout,
  type MultiViewOverlayCorner,
  type MultiViewOverlaySize,
  type MultiViewPreset,
  type ProfileAvatarIcon,
  type ProfileStartupAction,
  type ProfileSummary,
  type ServiceShortcut,
  type TextSize,
  type ThemeMode,
  type UiScaleMode,
  type UpdateProfileInput,
  type VideoDecodeMode,
} from '../shared/types.js';
import {
  deriveAllowedDomainsFromUrls,
  hashPin,
  normalizeAllowedDomain,
  validateServiceUrl,
  verifyPin,
} from './security.js';

export type EncryptedVpnRecord = {
  salt: string;
  iv: string;
  tag: string;
  ciphertext: string;
  endpoint: string;
  address: string;
  pinProtected: boolean;
}

type StoredProfile = {
  id: string;
  name: string;
  isKids: boolean;
  locale: LocaleCode;
  pinSalt: string | null;
  pinHash: string | null;
  avatarColor?: string;
  avatarIcon?: ProfileAvatarIcon;
  avatarImageDataUrl?: string;
  shortcuts: ServiceShortcut[];
  allowedDomains: string[];
  extraAllowedDomains?: string[];
  startupAction?: ProfileStartupAction;
  serviceFilters?: Record<string, ImageFilterProfile>;
  continueWatching?: ContinueWatchingItem[];
  multiViewPresets?: MultiViewPreset[];
  lastSessionUrls?: string[];
  vpnConfig?: EncryptedVpnRecord;
  vpnEnabled?: boolean;
}

function clamp(val: number, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function clampImageFilter(raw: Partial<ImageFilterProfile>): ImageFilterProfile {
  const fit =
    raw.fitMode === 'cover' || raw.fitMode === 'zoom219' || raw.fitMode === 'fill'
      ? raw.fitMode
      : 'contain';
  return {
    brightness: Number(clamp(raw.brightness ?? 1, 0.5, 1.5, 1).toFixed(2)),
    contrast: Number(clamp(raw.contrast ?? 1, 0.5, 1.5, 1).toFixed(2)),
    saturate: Number(clamp(raw.saturate ?? 1, 0, 2, 1).toFixed(2)),
    sharpness: Number(clamp(raw.sharpness ?? 0, 0, 1, 0).toFixed(2)),
    gamma: Number(clamp(raw.gamma ?? 1, 0.6, 1.4, 1).toFixed(2)),
    warmth: Number(clamp(raw.warmth ?? 0, -1, 1, 0).toFixed(2)),
    blackLift: Number(clamp(raw.blackLift ?? 0, 0, 0.35, 0).toFixed(2)),
    fitMode: fit,
  };
}

function isDefaultFilter(f: ImageFilterProfile): boolean {
  return (
    Math.abs(f.brightness - 1) < 0.005 &&
    Math.abs(f.contrast - 1) < 0.005 &&
    Math.abs(f.saturate - 1) < 0.005 &&
    f.sharpness < 0.005 &&
    Math.abs(f.gamma - 1) < 0.005 &&
    Math.abs(f.warmth) < 0.005 &&
    f.blackLift < 0.005 &&
    f.fitMode === 'contain'
  );
}

type WindowBoundsRecord = {
  width: number;
  height: number;
  maximized: boolean;
}

type StoreFile = {
  version: 1;
  settings: AppSettings;
  profiles: StoredProfile[];
  windowBounds?: WindowBoundsRecord;
}

const VALID_LOGICAL_BUTTONS = new Set<LogicalButton>([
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
]);

function cloneDefaultGamepadSettings(): GamepadSettings {
  return {
    cursorSpeed: 1,
    bindings: {
      ui: { ...DEFAULT_GAMEPAD_BINDINGS.ui },
      web: { ...DEFAULT_GAMEPAD_BINDINGS.web },
    },
  };
}

function sanitizeButton(val: unknown, fallback: LogicalButton): LogicalButton {
  return typeof val === 'string' && VALID_LOGICAL_BUTTONS.has(val as LogicalButton)
    ? (val as LogicalButton)
    : fallback;
}

function sanitizeGamepadSettings(raw: unknown): GamepadSettings {
  const def = cloneDefaultGamepadSettings();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Partial<GamepadSettings>;
  const speed =
    typeof obj.cursorSpeed === 'number' && Number.isFinite(obj.cursorSpeed)
      ? Math.max(0.5, Math.min(2, Number(obj.cursorSpeed.toFixed(2))))
      : 1;
  const uiRaw = (obj.bindings?.ui ?? {}) as Partial<GamepadBindings['ui']>;
  const webRaw = (obj.bindings?.web ?? {}) as Partial<GamepadBindings['web']>;
  return {
    cursorSpeed: speed,
    bindings: {
      ui: {
        confirm: sanitizeButton(uiRaw.confirm, def.bindings.ui.confirm),
        back: sanitizeButton(uiRaw.back, def.bindings.ui.back),
        menu: sanitizeButton(uiRaw.menu, def.bindings.ui.menu),
      },
      web: {
        click: sanitizeButton(webRaw.click, def.bindings.web.click),
        back: sanitizeButton(webRaw.back, def.bindings.web.back),
        playPause: sanitizeButton(webRaw.playPause, def.bindings.web.playPause),
        togglePanel: sanitizeButton(webRaw.togglePanel, def.bindings.web.togglePanel),
        prevTab: sanitizeButton(webRaw.prevTab, def.bindings.web.prevTab),
        nextTab: sanitizeButton(webRaw.nextTab, def.bindings.web.nextTab),
        fullscreen: sanitizeButton(webRaw.fullscreen, def.bindings.web.fullscreen),
        togglePip: sanitizeButton(webRaw.togglePip, def.bindings.web.togglePip),
        home: sanitizeButton(webRaw.home, def.bindings.web.home),
      },
    },
  };
}

const PURE_MODIFIERS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'AltGraph']);

function sanitizeShortcut(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 40) return fallback;
  const parts = trimmed.split('+').filter(Boolean);
  // Handle literal '+' key as the last token (e.g. "Control++")
  const hasTrailingPlus = trimmed.endsWith('+') && !trimmed.endsWith('++') ? false : trimmed.endsWith('++');
  const key = hasTrailingPlus ? '+' : parts[parts.length - 1];
  if (!key || PURE_MODIFIERS.has(key) || key === 'Escape') return fallback;
  const mods = hasTrailingPlus
    ? trimmed.slice(0, -2).split('+').filter(Boolean)
    : parts.slice(0, -1);
  const allowedMods = new Set(['Control', 'Alt', 'Shift', 'Meta']);
  for (const mod of mods) {
    if (!allowedMods.has(mod)) return fallback;
  }
  return trimmed;
}

function sanitizeKeyboardShortcuts(raw: unknown): KeyboardShortcuts {
  const def = { ...DEFAULT_KEYBOARD_SHORTCUTS };
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Partial<KeyboardShortcuts>;
  return {
    fullscreen: sanitizeShortcut(obj.fullscreen, def.fullscreen),
    togglePanel: sanitizeShortcut(obj.togglePanel, def.togglePanel),
    togglePip: sanitizeShortcut(obj.togglePip, def.togglePip),
    playPause: sanitizeShortcut(obj.playPause, def.playPause),
    home: sanitizeShortcut(obj.home, def.home),
    prevTab: sanitizeShortcut(obj.prevTab, def.prevTab),
    nextTab: sanitizeShortcut(obj.nextTab, def.nextTab),
    settings: sanitizeShortcut(obj.settings, def.settings),
  };
}

function sanitizeApiKey(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().slice(0, 128) : '';
}

const VALID_MAX_TABS = new Set<number>(MAX_TABS_OPTIONS);

function sanitizeMaxTabs(raw: unknown): MaxTabsOption {
  const n = Number(raw);
  return VALID_MAX_TABS.has(n) ? (n as MaxTabsOption) : 8;
}

const DEFAULT_SETTINGS: AppSettings = {
  locale: 'en-GB',
  onboardingCompleted: false,
  homeTourCompleted: false,
  textSize: 'normal',
  uiScale: 'auto',
  theme: 'dark',
  accentPreset: 'raspberry',
  homeLayout: 'list',
  showClock: true,
  ytTipDismissed: false,
  autoLoginProfileId: null,
  animationsEnabled: true,
  preventSleepDuringPlayback: false,
  blockTrackers: false,
  restoreTabsOnStartup: false,
  maxTabs: 8,
  videoDecodeMode: 'hardware',
  autoCheckUpdates: true,
  openSubtitlesApiKey: '',
  multiViewBgColor: '#000000',
  multiViewGap: 6,
  multiViewOverlayCorner: 'bottom-right',
  multiViewOverlaySize: 'medium',
  gamepad: cloneDefaultGamepadSettings(),
  shortcuts: { ...DEFAULT_KEYBOARD_SHORTCUTS },
};

const VALID_UI_SCALES = new Set<UiScaleMode>(['auto', 'deck', 'tv-1080', 'tv-4k']);
const VALID_AVATAR_ICONS = new Set<ProfileAvatarIcon>(PROFILE_AVATAR_ICONS);
const VALID_MULTIVIEW_PRESET_LAYOUTS = new Set<MultiViewLayout>([
  'split-h',
  'split-h-16x9',
  'split-h-70-30',
  'split-h-30-70',
  'split-h-16x9-70-30',
  'split-h-16x9-30-70',
  'split-v',
  'split-v-70-30',
  'triple-cols',
  'triple-16x9',
  'focus-side',
  'focus-bottom',
  'quad',
  'pip-overlay',
  'pip-overlay-2',
]);

function sanitizeAvatarColor(raw: unknown, fallbackIdx = 0): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw)) {
    return raw.toUpperCase();
  }
  return PROFILE_AVATAR_COLORS[fallbackIdx % PROFILE_AVATAR_COLORS.length];
}

function sanitizeAvatarIcon(raw: unknown): ProfileAvatarIcon {
  return typeof raw === 'string' && VALID_AVATAR_ICONS.has(raw as ProfileAvatarIcon)
    ? (raw as ProfileAvatarIcon)
    : 'initials';
}

function sanitizeMultiViewPresets(raw: unknown): MultiViewPreset[] {
  if (!Array.isArray(raw)) return [];
  const result: MultiViewPreset[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Partial<MultiViewPreset>;
    const name = typeof p.name === 'string' ? p.name.trim().slice(0, 40) : '';
    if (!name) continue;
    if (
      typeof p.layout !== 'string' ||
      !VALID_MULTIVIEW_PRESET_LAYOUTS.has(p.layout as MultiViewLayout)
    ) {
      continue;
    }
    if (!Array.isArray(p.urls)) continue;
    const cleanUrls: string[] = [];
    const cleanTitles: string[] = [];
    for (let i = 0; i < p.urls.length && cleanUrls.length < 4; i++) {
      const rawUrl = p.urls[i];
      if (typeof rawUrl !== 'string') continue;
      const checked = validateServiceUrl(rawUrl);
      if (!checked.ok || !checked.url) continue;
      cleanUrls.push(checked.url);
      const rawTitle = Array.isArray(p.titles) ? p.titles[i] : undefined;
      cleanTitles.push(
        typeof rawTitle === 'string' && rawTitle.trim()
          ? rawTitle.trim().slice(0, 60)
          : checked.url,
      );
    }
    if (cleanUrls.length < 2) continue;
    const preset: MultiViewPreset = {
      id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : crypto.randomUUID(),
      name,
      layout: p.layout as MultiViewLayout,
      urls: cleanUrls,
      titles: cleanTitles,
      ...(typeof p.backgroundColor === 'string' &&
      /^#[0-9a-fA-F]{6}$/.test(p.backgroundColor)
        ? { backgroundColor: p.backgroundColor.toUpperCase() }
        : {}),
      ...(p.gap === 0 || p.gap === 6 || p.gap === 12 ? { gap: p.gap } : {}),
      ...(p.overlayCorner && VALID_OVERLAY_CORNERS.has(p.overlayCorner)
        ? { overlayCorner: p.overlayCorner }
        : {}),
      ...(p.overlaySize && VALID_OVERLAY_SIZES.has(p.overlaySize)
        ? { overlaySize: p.overlaySize }
        : {}),
    };
    result.push(preset);
    if (result.length >= 12) break;
  }
  return result;
}

function sanitizeHexColor(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toUpperCase() : fallback;
}

function sanitizeGap(raw: unknown, fallback: number): number {
  if (raw === 0 || raw === 6 || raw === 12) return raw;
  return fallback;
}

const VALID_OVERLAY_CORNERS = new Set<MultiViewOverlayCorner>([
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
]);

const VALID_OVERLAY_SIZES = new Set<MultiViewOverlaySize>(['small', 'medium', 'large']);

const VALID_LOCALES = new Set<LocaleCode>([
  'es',
  'ca-valencia',
  'ca',
  'eu',
  'gl',
  'en-US',
  'en-GB',
  'fr',
  'de',
  'it',
  'pt',
  'pt-BR',
  'nl',
  'ja',
  'ko',
  'zh-CN',
  'pl',
  'ar',
  'ru',
  'tr',
]);

function normalizeLocale(raw: unknown, fallback: LocaleCode): LocaleCode {
  if (raw === 'en') return 'en-GB';
  if (typeof raw === 'string' && VALID_LOCALES.has(raw as LocaleCode)) {
    return raw as LocaleCode;
  }
  return fallback;
}

export function detectSystemLocale(candidates: readonly string[]): LocaleCode {
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (lower === 'c' || lower === 'posix' || lower.startsWith('c.') || lower.startsWith('posix.')) {
      continue;
    }
    const isValencia = lower.includes('@valencia') || lower.includes('-valencia');
    const withoutModifier = lower.split('@')[0];
    const withoutEncoding = withoutModifier.split('.')[0];
    const parts = withoutEncoding.split(/[-_]/).filter(Boolean);
    const lang = parts[0] ?? '';
    const region = parts[1] ?? '';

    switch (lang) {
      case 'ca':
        return isValencia ? 'ca-valencia' : 'ca';
      case 'es':
        return 'es';
      case 'eu':
        return 'eu';
      case 'gl':
        return 'gl';
      case 'en':
        return region === 'us' ? 'en-US' : 'en-GB';
      case 'pt':
        return region === 'br' ? 'pt-BR' : 'pt';
      case 'fr':
        return 'fr';
      case 'de':
        return 'de';
      case 'it':
        return 'it';
      case 'nl':
        return 'nl';
      case 'ja':
        return 'ja';
      case 'ko':
        return 'ko';
      case 'zh':
        return 'zh-CN';
      case 'pl':
        return 'pl';
      case 'ar':
        return 'ar';
      case 'ru':
        return 'ru';
      case 'tr':
        return 'tr';
      default:
        continue;
    }
  }
  return 'en-GB';
}

const VALID_TEXT_SIZES = new Set<TextSize>(['small', 'normal', 'large', 'xlarge']);
const VALID_THEMES = new Set<ThemeMode>(['dark', 'oled', 'light']);
const VALID_ACCENTS = new Set<AccentPreset>(ACCENT_PRESETS.map((a) => a.id));
const VALID_HOME_LAYOUTS = new Set<HomeLayoutMode>(['list', 'grid']);
const VALID_DECODE = new Set<VideoDecodeMode>(['hardware', 'software']);

function isValidAvatarImageDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 160_000 &&
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
}

function sanitizeExtraAllowedDomains(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const norm = normalizeAllowedDomain(item);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
    if (out.length >= 50) break;
  }
  return out;
}

function computeAllowedDomains(
  shortcuts: ServiceShortcut[],
  extraAllowedDomains: string[],
): string[] {
  const set = new Set<string>(deriveAllowedDomainsFromUrls(shortcuts.map((s) => s.url)));
  for (const d of extraAllowedDomains) {
    const norm = normalizeAllowedDomain(d);
    if (norm) set.add(norm);
  }
  return Array.from(set);
}

function sanitizeStartupAction(
  raw: unknown,
  presets: MultiViewPreset[],
  isKids: boolean,
): ProfileStartupAction {
  if (isKids || !raw || typeof raw !== 'object') return { type: 'home' };
  const obj = raw as { type?: unknown; presetId?: unknown };
  if (obj.type === 'livetv') return { type: 'livetv' };
  if (
    obj.type === 'preset' &&
    typeof obj.presetId === 'string' &&
    presets.some((p) => p.id === obj.presetId)
  ) {
    return { type: 'preset', presetId: obj.presetId };
  }
  return { type: 'home' };
}

function isValidIconDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 90_000 &&
    /^data:image\/(png|jpeg|webp|x-icon);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
}

function migrateLegacyUiScale(raw: unknown): TextSize {
  if (raw === 'tv-1080') return 'large';
  if (raw === 'tv-4k') return 'xlarge';
  return 'normal';
}

export function getStorePath(userDataDir: string): string {
  return path.join(userDataDir, 'genetta-store.json');
}

export function readVideoDecodeModeSync(userDataDir: string): VideoDecodeMode {
  try {
    const raw = fs.readFileSync(getStorePath(userDataDir), 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreFile>;
    const mode = parsed.settings?.videoDecodeMode;
    return mode === 'software' ? 'software' : 'hardware';
  } catch {
    return 'hardware';
  }
}

export function toProfileSummary(profile: StoredProfile): ProfileSummary {
  const presets = sanitizeMultiViewPresets(profile.multiViewPresets);
  const extraAllowedDomains = sanitizeExtraAllowedDomains(profile.extraAllowedDomains);
  return {
    id: profile.id,
    name: profile.name,
    isKids: profile.isKids,
    hasPin: Boolean(profile.pinHash && profile.pinSalt),
    avatarColor: sanitizeAvatarColor(profile.avatarColor, 0),
    avatarIcon: sanitizeAvatarIcon(profile.avatarIcon),
    ...(isValidAvatarImageDataUrl(profile.avatarImageDataUrl)
      ? { avatarImageDataUrl: profile.avatarImageDataUrl }
      : {}),
    shortcuts: profile.shortcuts,
    allowedDomains: profile.allowedDomains,
    extraAllowedDomains,
    startupAction: sanitizeStartupAction(profile.startupAction, presets, profile.isKids),
    locale: profile.locale,
    continueWatching: Array.isArray(profile.continueWatching)
      ? profile.continueWatching
      : [],
    multiViewPresets: presets,
  };
}

export class GenettaStore {
  private readonly filePath: string;
  private readonly defaultLocale: LocaleCode;
  private data: StoreFile;

  constructor(
    userDataDir: string,
    defaultLocale: LocaleCode = DEFAULT_SETTINGS.locale,
  ) {
    this.filePath = getStorePath(userDataDir);
    this.defaultLocale = normalizeLocale(defaultLocale, DEFAULT_SETTINGS.locale);
    this.data = this.load();
  }

  private load(): StoreFile {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreFile>;
      const profiles = Array.isArray(parsed.profiles)
        ? parsed.profiles.map((p, idx) => {
            const presets = sanitizeMultiViewPresets(p.multiViewPresets);
            const extra = sanitizeExtraAllowedDomains(p.extraAllowedDomains);
            return {
              ...p,
              locale: normalizeLocale(p.locale, DEFAULT_SETTINGS.locale),
              avatarColor: sanitizeAvatarColor(p.avatarColor, idx),
              avatarIcon: sanitizeAvatarIcon(p.avatarIcon),
              ...(isValidAvatarImageDataUrl(p.avatarImageDataUrl)
                ? { avatarImageDataUrl: p.avatarImageDataUrl }
                : {}),
              extraAllowedDomains: extra,
              allowedDomains: computeAllowedDomains(
                Array.isArray(p.shortcuts) ? p.shortcuts : [],
                extra,
              ),
              startupAction: sanitizeStartupAction(p.startupAction, presets, Boolean(p.isKids)),
              multiViewPresets: presets,
            };
          })
        : [];
      const rawAutoId = parsed.settings?.autoLoginProfileId;
      const validAutoId =
        typeof rawAutoId === 'string' &&
        profiles.some((p) => p.id === rawAutoId && !(p.pinHash && p.pinSalt))
          ? rawAutoId
          : null;
      const rawUiScale = (parsed.settings as { uiScale?: unknown } | undefined)?.uiScale;
      const settings: AppSettings = {
        locale: normalizeLocale(parsed.settings?.locale, DEFAULT_SETTINGS.locale),
        onboardingCompleted:
          typeof parsed.settings?.onboardingCompleted === 'boolean'
            ? parsed.settings.onboardingCompleted
            : false,
        homeTourCompleted:
          typeof parsed.settings?.homeTourCompleted === 'boolean'
            ? parsed.settings.homeTourCompleted
            : Boolean(parsed.settings?.onboardingCompleted),
        textSize:
          parsed.settings && VALID_TEXT_SIZES.has(parsed.settings.textSize)
            ? parsed.settings.textSize
            : migrateLegacyUiScale(rawUiScale),
        uiScale:
          typeof rawUiScale === 'string' && VALID_UI_SCALES.has(rawUiScale as UiScaleMode)
            ? (rawUiScale as UiScaleMode)
            : DEFAULT_SETTINGS.uiScale,
        theme:
          parsed.settings && VALID_THEMES.has(parsed.settings.theme)
            ? parsed.settings.theme
            : DEFAULT_SETTINGS.theme,
        accentPreset:
          parsed.settings && VALID_ACCENTS.has(parsed.settings.accentPreset)
            ? parsed.settings.accentPreset
            : DEFAULT_SETTINGS.accentPreset,
        homeLayout:
          parsed.settings && VALID_HOME_LAYOUTS.has(parsed.settings.homeLayout)
            ? parsed.settings.homeLayout
            : DEFAULT_SETTINGS.homeLayout,
        showClock:
          typeof parsed.settings?.showClock === 'boolean'
            ? parsed.settings.showClock
            : DEFAULT_SETTINGS.showClock,
        ytTipDismissed:
          typeof parsed.settings?.ytTipDismissed === 'boolean'
            ? parsed.settings.ytTipDismissed
            : false,
        autoLoginProfileId: validAutoId,
        animationsEnabled:
          typeof parsed.settings?.animationsEnabled === 'boolean'
            ? parsed.settings.animationsEnabled
            : DEFAULT_SETTINGS.animationsEnabled,
        preventSleepDuringPlayback:
          typeof parsed.settings?.preventSleepDuringPlayback === 'boolean'
            ? parsed.settings.preventSleepDuringPlayback
            : DEFAULT_SETTINGS.preventSleepDuringPlayback,
        blockTrackers:
          typeof parsed.settings?.blockTrackers === 'boolean'
            ? parsed.settings.blockTrackers
            : DEFAULT_SETTINGS.blockTrackers,
        restoreTabsOnStartup:
          typeof parsed.settings?.restoreTabsOnStartup === 'boolean'
            ? parsed.settings.restoreTabsOnStartup
            : DEFAULT_SETTINGS.restoreTabsOnStartup,
        maxTabs: sanitizeMaxTabs(parsed.settings?.maxTabs),
        videoDecodeMode:
          parsed.settings && VALID_DECODE.has(parsed.settings.videoDecodeMode)
            ? parsed.settings.videoDecodeMode
            : DEFAULT_SETTINGS.videoDecodeMode,
        autoCheckUpdates:
          typeof parsed.settings?.autoCheckUpdates === 'boolean'
            ? parsed.settings.autoCheckUpdates
            : DEFAULT_SETTINGS.autoCheckUpdates,
        openSubtitlesApiKey: sanitizeApiKey(parsed.settings?.openSubtitlesApiKey),
        multiViewBgColor: sanitizeHexColor(
          parsed.settings?.multiViewBgColor,
          DEFAULT_SETTINGS.multiViewBgColor,
        ),
        multiViewGap: sanitizeGap(
          parsed.settings?.multiViewGap,
          DEFAULT_SETTINGS.multiViewGap,
        ),
        multiViewOverlayCorner:
          parsed.settings &&
          VALID_OVERLAY_CORNERS.has(parsed.settings.multiViewOverlayCorner)
            ? parsed.settings.multiViewOverlayCorner
            : DEFAULT_SETTINGS.multiViewOverlayCorner,
        multiViewOverlaySize:
          parsed.settings &&
          VALID_OVERLAY_SIZES.has(parsed.settings.multiViewOverlaySize)
            ? parsed.settings.multiViewOverlaySize
            : DEFAULT_SETTINGS.multiViewOverlaySize,
        gamepad: sanitizeGamepadSettings(parsed.settings?.gamepad),
        shortcuts: sanitizeKeyboardShortcuts(parsed.settings?.shortcuts),
      };
      return {
        version: 1,
        settings,
        profiles,
        ...(parsed.windowBounds && typeof parsed.windowBounds === 'object'
          ? { windowBounds: parsed.windowBounds }
          : {}),
      };
    } catch {
      return {
        version: 1,
        settings: { ...DEFAULT_SETTINGS, locale: this.defaultLocale },
        profiles: [],
      };
    }
  }

  private save(): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true, mode: 0o700 });
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), {
      encoding: 'utf-8',
      mode: 0o600,
    });
    fs.chmodSync(tmpPath, 0o600);
    fs.renameSync(tmpPath, this.filePath);
  }

  getSettings(): AppSettings {
    return { ...this.data.settings };
  }

  getWindowBounds(): WindowBoundsRecord | null {
    const raw = this.data.windowBounds;
    if (!raw || typeof raw.width !== 'number' || typeof raw.height !== 'number') {
      return null;
    }
    return {
      width: Math.max(960, Math.min(7680, Math.round(raw.width))),
      height: Math.max(600, Math.min(4320, Math.round(raw.height))),
      maximized: Boolean(raw.maximized),
    };
  }

  setWindowBounds(bounds: WindowBoundsRecord): void {
    this.data.windowBounds = {
      width: Math.max(960, Math.min(7680, Math.round(bounds.width))),
      height: Math.max(600, Math.min(4320, Math.round(bounds.height))),
      maximized: Boolean(bounds.maximized),
    };
    this.save();
  }

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    if (patch.locale) {
      this.data.settings.locale = normalizeLocale(patch.locale, this.data.settings.locale);
    }
    if (typeof patch.onboardingCompleted === 'boolean') {
      this.data.settings.onboardingCompleted = patch.onboardingCompleted;
    }
    if (typeof patch.homeTourCompleted === 'boolean') {
      this.data.settings.homeTourCompleted = patch.homeTourCompleted;
    }
    if (patch.textSize && VALID_TEXT_SIZES.has(patch.textSize)) {
      this.data.settings.textSize = patch.textSize;
    }
    if (patch.uiScale && VALID_UI_SCALES.has(patch.uiScale)) {
      this.data.settings.uiScale = patch.uiScale;
    }
    if (patch.theme && VALID_THEMES.has(patch.theme)) {
      this.data.settings.theme = patch.theme;
    }
    if (patch.accentPreset && VALID_ACCENTS.has(patch.accentPreset)) {
      this.data.settings.accentPreset = patch.accentPreset;
    }
    if (patch.homeLayout && VALID_HOME_LAYOUTS.has(patch.homeLayout)) {
      this.data.settings.homeLayout = patch.homeLayout;
    }
    if (typeof patch.showClock === 'boolean') {
      this.data.settings.showClock = patch.showClock;
    }
    if (typeof patch.ytTipDismissed === 'boolean') {
      this.data.settings.ytTipDismissed = patch.ytTipDismissed;
    }
    if (patch.autoLoginProfileId !== undefined) {
      if (patch.autoLoginProfileId === null) {
        this.data.settings.autoLoginProfileId = null;
      } else if (typeof patch.autoLoginProfileId === 'string') {
        const target = this.getRawProfile(patch.autoLoginProfileId);
        this.data.settings.autoLoginProfileId =
          target && !(target.pinHash && target.pinSalt) ? target.id : null;
      }
    }
    if (typeof patch.animationsEnabled === 'boolean') {
      this.data.settings.animationsEnabled = patch.animationsEnabled;
    }
    if (typeof patch.preventSleepDuringPlayback === 'boolean') {
      this.data.settings.preventSleepDuringPlayback = patch.preventSleepDuringPlayback;
    }
    if (typeof patch.blockTrackers === 'boolean') {
      this.data.settings.blockTrackers = patch.blockTrackers;
    }
    if (typeof patch.restoreTabsOnStartup === 'boolean') {
      this.data.settings.restoreTabsOnStartup = patch.restoreTabsOnStartup;
    }
    if (patch.maxTabs !== undefined) {
      this.data.settings.maxTabs = sanitizeMaxTabs(patch.maxTabs);
    }
    if (patch.videoDecodeMode && VALID_DECODE.has(patch.videoDecodeMode)) {
      this.data.settings.videoDecodeMode = patch.videoDecodeMode;
    }
    if (typeof patch.autoCheckUpdates === 'boolean') {
      this.data.settings.autoCheckUpdates = patch.autoCheckUpdates;
    }
    if (patch.openSubtitlesApiKey !== undefined) {
      this.data.settings.openSubtitlesApiKey = sanitizeApiKey(patch.openSubtitlesApiKey);
    }
    if (patch.multiViewBgColor !== undefined) {
      this.data.settings.multiViewBgColor = sanitizeHexColor(
        patch.multiViewBgColor,
        this.data.settings.multiViewBgColor,
      );
    }
    if (patch.multiViewGap !== undefined) {
      this.data.settings.multiViewGap = sanitizeGap(
        patch.multiViewGap,
        this.data.settings.multiViewGap,
      );
    }
    if (
      patch.multiViewOverlayCorner &&
      VALID_OVERLAY_CORNERS.has(patch.multiViewOverlayCorner)
    ) {
      this.data.settings.multiViewOverlayCorner = patch.multiViewOverlayCorner;
    }
    if (
      patch.multiViewOverlaySize &&
      VALID_OVERLAY_SIZES.has(patch.multiViewOverlaySize)
    ) {
      this.data.settings.multiViewOverlaySize = patch.multiViewOverlaySize;
    }
    if (patch.gamepad) {
      this.data.settings.gamepad = sanitizeGamepadSettings(patch.gamepad);
    }
    if (patch.shortcuts) {
      this.data.settings.shortcuts = sanitizeKeyboardShortcuts(patch.shortcuts);
    }
    this.save();
    return this.getSettings();
  }

  getProfileSummaries(): ProfileSummary[] {
    return this.data.profiles.map(toProfileSummary);
  }

  getRawProfile(id: string): StoredProfile | undefined {
    return this.data.profiles.find((p) => p.id === id);
  }

  createProfile(input: CreateProfileInput): ProfileSummary {
    const cleanName = input.name.trim().slice(0, 40);
    if (!cleanName) {
      throw new Error('Profile name required');
    }
    const locale: LocaleCode = normalizeLocale(input.locale, this.data.settings.locale);

    const cleanShortcuts: ServiceShortcut[] = [];
    for (const s of input.shortcuts) {
      const checked = validateServiceUrl(s.url);
      if (!checked.ok || !checked.url) continue;
      cleanShortcuts.push({
        id: s.id || crypto.randomUUID(),
        name: s.name.trim().slice(0, 40),
        url: checked.url,
        category: s.category,
        accentColor: /^#[0-9a-fA-F]{6}$/.test(s.accentColor) ? s.accentColor : '#E14C79',
        isCustom: Boolean(s.isCustom),
        ...(s.isFavorite ? { isFavorite: true } : {}),
        ...(isValidIconDataUrl(s.iconDataUrl) ? { iconDataUrl: s.iconDataUrl } : {}),
      });
    }

    let pinSalt: string | null = null;
    let pinHash: string | null = null;
    if (input.pin && input.pin.trim().length > 0) {
      const hashed = hashPin(input.pin.trim());
      pinSalt = hashed.salt;
      pinHash = hashed.hash;
    }

    const profile: StoredProfile = {
      id: crypto.randomUUID(),
      name: cleanName,
      isKids: Boolean(input.isKids),
      locale,
      pinSalt,
      pinHash,
      avatarColor: sanitizeAvatarColor(input.avatarColor, this.data.profiles.length),
      avatarIcon: sanitizeAvatarIcon(input.avatarIcon),
      ...(isValidAvatarImageDataUrl(input.avatarImageDataUrl)
        ? { avatarImageDataUrl: input.avatarImageDataUrl }
        : {}),
      shortcuts: cleanShortcuts,
      allowedDomains: deriveAllowedDomainsFromUrls(cleanShortcuts.map((s) => s.url)),
      extraAllowedDomains: [],
      startupAction: { type: 'home' },
      multiViewPresets: [],
    };

    this.data.profiles.push(profile);
    this.save();
    return toProfileSummary(profile);
  }

  verifyProfilePin(profileId: string, pin: string): boolean {
    const profile = this.getRawProfile(profileId);
    if (!profile) return false;
    if (!profile.pinHash || !profile.pinSalt) return true;
    return verifyPin(pin.trim(), profile.pinSalt, profile.pinHash);
  }

  deleteProfile(profileId: string): boolean {
    const idx = this.data.profiles.findIndex((p) => p.id === profileId);
    if (idx === -1) return false;
    this.data.profiles.splice(idx, 1);
    if (this.data.settings.autoLoginProfileId === profileId) {
      this.data.settings.autoLoginProfileId = null;
    }
    this.save();
    return true;
  }

  updateProfile(profileId: string, input: UpdateProfileInput): ProfileSummary | null {
    const profile = this.getRawProfile(profileId);
    if (!profile) return null;

    if (typeof input.name === 'string') {
      const cleanName = input.name.trim().slice(0, 40);
      if (cleanName) profile.name = cleanName;
    }
    if (input.locale) {
      profile.locale = normalizeLocale(input.locale, profile.locale);
    }
    if (input.avatarColor !== undefined) {
      profile.avatarColor = sanitizeAvatarColor(
        input.avatarColor,
        this.data.profiles.indexOf(profile),
      );
    }
    if (input.avatarIcon !== undefined) {
      profile.avatarIcon = sanitizeAvatarIcon(input.avatarIcon);
    }
    if (input.avatarImageDataUrl === null) {
      delete profile.avatarImageDataUrl;
    } else if (isValidAvatarImageDataUrl(input.avatarImageDataUrl)) {
      profile.avatarImageDataUrl = input.avatarImageDataUrl;
    }
    if (typeof input.isKids === 'boolean') {
      profile.isKids = input.isKids;
    }
    if (input.extraAllowedDomains !== undefined) {
      profile.extraAllowedDomains = sanitizeExtraAllowedDomains(input.extraAllowedDomains);
    }
    const presets = sanitizeMultiViewPresets(profile.multiViewPresets);
    if (input.startupAction !== undefined) {
      profile.startupAction = sanitizeStartupAction(
        input.startupAction,
        presets,
        profile.isKids,
      );
    } else if (profile.isKids) {
      profile.startupAction = { type: 'home' };
    }

    if (input.newPin === null) {
      profile.pinSalt = null;
      profile.pinHash = null;
    } else if (typeof input.newPin === 'string') {
      const cleanPin = input.newPin.trim();
      if (cleanPin.length >= 4 && cleanPin.length <= 12) {
        const hashed = hashPin(cleanPin);
        profile.pinSalt = hashed.salt;
        profile.pinHash = hashed.hash;
        if (this.data.settings.autoLoginProfileId === profileId) {
          this.data.settings.autoLoginProfileId = null;
        }
      }
    }

    profile.allowedDomains = computeAllowedDomains(
      profile.shortcuts,
      profile.extraAllowedDomains ?? [],
    );
    this.save();
    return toProfileSummary(profile);
  }

  reorderProfiles(orderedIds: string[]): ProfileSummary[] {
    const byId = new Map(this.data.profiles.map((p) => [p.id, p]));
    const next: StoredProfile[] = [];
    const seen = new Set<string>();
    for (const id of orderedIds) {
      if (typeof id !== 'string' || seen.has(id)) continue;
      const found = byId.get(id);
      if (found) {
        next.push(found);
        seen.add(id);
      }
    }
    for (const p of this.data.profiles) {
      if (!seen.has(p.id)) {
        next.push(p);
      }
    }
    this.data.profiles = next;
    this.save();
    return this.getProfileSummaries();
  }

  updateProfileLocale(profileId: string, locale: LocaleCode): ProfileSummary | null {
    const profile = this.getRawProfile(profileId);
    if (!profile) return null;
    profile.locale = normalizeLocale(locale, profile.locale);
    this.save();
    return toProfileSummary(profile);
  }

  updateProfileAppearance(
    profileId: string,
    patch: { avatarColor?: string; avatarIcon?: ProfileAvatarIcon },
  ): ProfileSummary | null {
    const profile = this.getRawProfile(profileId);
    if (!profile) return null;
    if (patch.avatarColor !== undefined) {
      profile.avatarColor = sanitizeAvatarColor(
        patch.avatarColor,
        this.data.profiles.indexOf(profile),
      );
    }
    if (patch.avatarIcon !== undefined) {
      profile.avatarIcon = sanitizeAvatarIcon(patch.avatarIcon);
    }
    this.save();
    return toProfileSummary(profile);
  }

  saveMultiViewPreset(
    profileId: string,
    input: Omit<MultiViewPreset, 'id'>,
  ): ProfileSummary | null {
    const profile = this.getRawProfile(profileId);
    if (!profile) return null;
    const sanitized = sanitizeMultiViewPresets([
      { ...input, id: crypto.randomUUID() },
    ]);
    if (sanitized.length === 0) return null;
    const nextPreset = sanitized[0];
    const list = sanitizeMultiViewPresets(profile.multiViewPresets);
    const existingIdx = list.findIndex(
      (p) => p.name.toLowerCase() === nextPreset.name.toLowerCase(),
    );
    if (existingIdx !== -1) {
      nextPreset.id = list[existingIdx].id;
      list[existingIdx] = nextPreset;
    } else {
      list.unshift(nextPreset);
    }
    profile.multiViewPresets = list.slice(0, 12);
    this.save();
    return toProfileSummary(profile);
  }

  deleteMultiViewPreset(profileId: string, presetId: string): ProfileSummary | null {
    const profile = this.getRawProfile(profileId);
    if (!profile) return null;
    const list = sanitizeMultiViewPresets(profile.multiViewPresets);
    profile.multiViewPresets = list.filter((p) => p.id !== presetId);
    if (
      profile.startupAction?.type === 'preset' &&
      profile.startupAction.presetId === presetId
    ) {
      profile.startupAction = { type: 'home' };
    }
    this.save();
    return toProfileSummary(profile);
  }

  getProfileLastSessionUrls(profileId: string): string[] {
    const profile = this.getRawProfile(profileId);
    if (!profile || !Array.isArray(profile.lastSessionUrls)) return [];
    const clean: string[] = [];
    for (const raw of profile.lastSessionUrls) {
      if (typeof raw !== 'string') continue;
      const checked = validateServiceUrl(raw);
      if (!checked.ok || !checked.url) continue;
      clean.push(checked.url);
      if (clean.length >= 12) break;
    }
    return clean;
  }

  setProfileLastSessionUrls(profileId: string, urls: string[]): void {
    const profile = this.getRawProfile(profileId);
    if (!profile) return;
    const clean: string[] = [];
    for (const raw of urls) {
      if (typeof raw !== 'string') continue;
      const checked = validateServiceUrl(raw);
      if (!checked.ok || !checked.url) continue;
      clean.push(checked.url);
      if (clean.length >= 12) break;
    }
    const prev = Array.isArray(profile.lastSessionUrls) ? profile.lastSessionUrls : [];
    if (
      prev.length === clean.length &&
      prev.every((val, i) => val === clean[i])
    ) {
      return;
    }
    profile.lastSessionUrls = clean;
    this.save();
  }

  clearProfileLastSessionUrls(profileId: string): void {
    const profile = this.getRawProfile(profileId);
    if (!profile || !profile.lastSessionUrls?.length) return;
    profile.lastSessionUrls = [];
    this.save();
  }

  updateShortcuts(profileId: string, shortcuts: ServiceShortcut[]): ProfileSummary | null {
    const profile = this.getRawProfile(profileId);
    if (!profile) return null;

    const cleanShortcuts: ServiceShortcut[] = [];
    for (const s of shortcuts) {
      const checked = validateServiceUrl(s.url);
      if (!checked.ok || !checked.url) continue;
      cleanShortcuts.push({
        id: s.id || crypto.randomUUID(),
        name: s.name.trim().slice(0, 40),
        url: checked.url,
        category: s.category,
        accentColor: /^#[0-9a-fA-F]{6}$/.test(s.accentColor) ? s.accentColor : '#E14C79',
        isCustom: Boolean(s.isCustom),
        ...(s.isFavorite ? { isFavorite: true } : {}),
        ...(isValidIconDataUrl(s.iconDataUrl) ? { iconDataUrl: s.iconDataUrl } : {}),
      });
    }

    profile.shortcuts = cleanShortcuts;
    profile.allowedDomains = computeAllowedDomains(
      cleanShortcuts,
      profile.extraAllowedDomains ?? [],
    );
    this.save();
    return toProfileSummary(profile);
  }

  updateShortcutIcon(profileId: string, shortcutId: string, iconDataUrl: string): boolean {
    if (!isValidIconDataUrl(iconDataUrl)) return false;
    const profile = this.getRawProfile(profileId);
    if (!profile) return false;
    const shortcut = profile.shortcuts.find((s) => s.id === shortcutId);
    if (!shortcut || shortcut.iconDataUrl === iconDataUrl) return false;
    shortcut.iconDataUrl = iconDataUrl;
    this.save();
    return true;
  }

  getServiceFilter(profileId: string, domain: string): ImageFilterProfile {
    const profile = this.getRawProfile(profileId);
    const saved = profile?.serviceFilters?.[domain.toLowerCase()];
    if (!saved) return { ...DEFAULT_IMAGE_FILTER };
    return clampImageFilter(saved);
  }

  setServiceFilter(
    profileId: string,
    domain: string,
    raw: Partial<ImageFilterProfile>,
  ): ImageFilterProfile {
    const profile = this.getRawProfile(profileId);
    const next = clampImageFilter(raw);
    if (!profile || !domain) return next;
    const key = domain.toLowerCase();
    if (!profile.serviceFilters) {
      profile.serviceFilters = {};
    }
    if (isDefaultFilter(next)) {
      delete profile.serviceFilters[key];
    } else {
      profile.serviceFilters[key] = next;
    }
    this.save();
    return next;
  }

  private stripHash(rawUrl: string): string {
    try {
      const u = new URL(rawUrl);
      u.hash = '';
      if (/(^|\.)(youtube\.com|youtu\.be)$/i.test(u.hostname)) {
        u.searchParams.delete('t');
      }
      return u.toString();
    } catch {
      return rawUrl.split('#')[0];
    }
  }

  upsertContinueWatching(profileId: string, item: ContinueWatchingItem): boolean {
    const profile = this.getRawProfile(profileId);
    if (!profile) return false;
    const checked = validateServiceUrl(item.url);
    if (!checked.ok || !checked.url) return false;
    if (!Number.isFinite(item.durationSec) || item.durationSec < 120) return false;
    if (!Number.isFinite(item.positionSec) || item.positionSec < 0) return false;

    const cleanUrl = this.stripHash(checked.url);
    const list = Array.isArray(profile.continueWatching)
      ? [...profile.continueWatching]
      : [];
    const ratio = item.positionSec / item.durationSec;
    const existingIdx = list.findIndex((x) => this.stripHash(x.url) === cleanUrl);

    if (ratio >= 0.95) {
      if (existingIdx === -1) return false;
      list.splice(existingIdx, 1);
      profile.continueWatching = list;
      this.save();
      return true;
    }

    if (ratio < 0.02) return false;

    const record: ContinueWatchingItem = {
      url: cleanUrl,
      title: (item.title || item.domain || cleanUrl).trim().slice(0, 80),
      domain: item.domain.trim().slice(0, 80),
      positionSec: Math.floor(item.positionSec),
      durationSec: Math.floor(item.durationSec),
      updatedAt: item.updatedAt || Date.now(),
    };

    if (existingIdx !== -1) {
      list[existingIdx] = record;
    } else {
      list.push(record);
    }

    list.sort((a, b) => b.updatedAt - a.updatedAt);
    profile.continueWatching = list.slice(0, 8);
    this.save();
    return true;
  }

  removeContinueWatching(profileId: string, url: string): ProfileSummary | null {
    const profile = this.getRawProfile(profileId);
    if (!profile || !Array.isArray(profile.continueWatching)) {
      return profile ? toProfileSummary(profile) : null;
    }
    const target = this.stripHash(url);
    profile.continueWatching = profile.continueWatching.filter(
      (x) => this.stripHash(x.url) !== target,
    );
    this.save();
    return toProfileSummary(profile);
  }

  clearContinueWatching(profileId: string): void {
    const profile = this.getRawProfile(profileId);
    if (!profile || !profile.continueWatching?.length) return;
    profile.continueWatching = [];
    this.save();
  }

  getProfileVpnRecord(profileId: string): {
    record: EncryptedVpnRecord | null;
    enabled: boolean;
  } {
    const profile = this.getRawProfile(profileId);
    if (!profile) {
      return { record: null, enabled: false };
    }
    return {
      record: profile.vpnConfig ?? null,
      enabled: Boolean(profile.vpnEnabled && profile.vpnConfig),
    };
  }

  setProfileVpnRecord(profileId: string, record: EncryptedVpnRecord | null): boolean {
    const profile = this.getRawProfile(profileId);
    if (!profile) return false;
    if (record) {
      profile.vpnConfig = record;
    } else {
      delete profile.vpnConfig;
      profile.vpnEnabled = false;
    }
    this.save();
    return true;
  }

  setProfileVpnEnabled(profileId: string, enabled: boolean): boolean {
    const profile = this.getRawProfile(profileId);
    if (!profile) return false;
    profile.vpnEnabled = Boolean(enabled && profile.vpnConfig);
    this.save();
    return true;
  }

  getProfileStorageCounts(profileId: string): {
    shortcutsCount: number;
    filtersCount: number;
    continueWatchingCount: number;
    vpnConfigured: boolean;
    vpnPinProtected: boolean;
  } {
    const profile = this.getRawProfile(profileId);
    if (!profile) {
      return {
        shortcutsCount: 0,
        filtersCount: 0,
        continueWatchingCount: 0,
        vpnConfigured: false,
        vpnPinProtected: false,
      };
    }
    return {
      shortcutsCount: profile.shortcuts.length,
      filtersCount: profile.serviceFilters ? Object.keys(profile.serviceFilters).length : 0,
      continueWatchingCount: Array.isArray(profile.continueWatching)
        ? profile.continueWatching.length
        : 0,
      vpnConfigured: Boolean(profile.vpnConfig),
      vpnPinProtected: Boolean(profile.vpnConfig?.pinProtected),
    };
  }

  exportSafeBackup(): Record<string, unknown> {
    return {
      format: 'tpp-genetta-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: {
        ...this.getSettings(),
        openSubtitlesApiKey: '',
      },
      profiles: this.data.profiles.map((p) => ({
        name: p.name,
        isKids: p.isKids,
        locale: p.locale,
        avatarColor: sanitizeAvatarColor(p.avatarColor, 0),
        avatarIcon: sanitizeAvatarIcon(p.avatarIcon),
        ...(isValidAvatarImageDataUrl(p.avatarImageDataUrl)
          ? { avatarImageDataUrl: p.avatarImageDataUrl }
          : {}),
        extraAllowedDomains: sanitizeExtraAllowedDomains(p.extraAllowedDomains),
        startupAction: sanitizeStartupAction(
          p.startupAction,
          sanitizeMultiViewPresets(p.multiViewPresets),
          p.isKids,
        ),
        shortcuts: p.shortcuts,
        serviceFilters: p.serviceFilters ?? {},
        multiViewPresets: sanitizeMultiViewPresets(p.multiViewPresets),
      })),
    };
  }

  importSafeBackup(raw: unknown): { importedProfiles: number } {
    if (!raw || typeof raw !== 'object') {
      throw new Error('invalid-backup');
    }
    const obj = raw as {
      format?: unknown;
      version?: unknown;
      settings?: Partial<AppSettings>;
      profiles?: unknown;
    };
    if (obj.format !== 'tpp-genetta-backup' || obj.version !== 1) {
      throw new Error('invalid-backup');
    }
    if (obj.settings && typeof obj.settings === 'object') {
      const incoming = { ...obj.settings };
      const incomingKey = sanitizeApiKey(incoming.openSubtitlesApiKey);
      if (!incomingKey) {
        delete incoming.openSubtitlesApiKey;
      }
      this.updateSettings(incoming);
    }

    let importedProfiles = 0;
    if (Array.isArray(obj.profiles)) {
      for (const entry of obj.profiles) {
        if (!entry || typeof entry !== 'object') continue;
        const p = entry as {
          name?: unknown;
          isKids?: unknown;
          locale?: unknown;
          avatarColor?: unknown;
          avatarIcon?: unknown;
          avatarImageDataUrl?: unknown;
          extraAllowedDomains?: unknown;
          startupAction?: unknown;
          shortcuts?: unknown;
          serviceFilters?: unknown;
          multiViewPresets?: unknown;
        };
        const cleanName = typeof p.name === 'string' ? p.name.trim().slice(0, 40) : '';
        if (!cleanName) continue;

        const cleanShortcuts: ServiceShortcut[] = [];
        if (Array.isArray(p.shortcuts)) {
          for (const s of p.shortcuts) {
            if (!s || typeof s !== 'object') continue;
            const sh = s as Partial<ServiceShortcut>;
            if (typeof sh.url !== 'string' || typeof sh.name !== 'string') continue;
            const checked = validateServiceUrl(sh.url);
            if (!checked.ok || !checked.url) continue;
            cleanShortcuts.push({
              id: typeof sh.id === 'string' && sh.id ? sh.id : crypto.randomUUID(),
              name: sh.name.trim().slice(0, 40),
              url: checked.url,
              category: sh.category ?? 'custom',
              accentColor:
                typeof sh.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(sh.accentColor)
                  ? sh.accentColor
                  : '#E14C79',
              isCustom: Boolean(sh.isCustom),
              ...(sh.isFavorite ? { isFavorite: true } : {}),
              ...(isValidIconDataUrl(sh.iconDataUrl) ? { iconDataUrl: sh.iconDataUrl } : {}),
            });
          }
        }

        const cleanFilters: Record<string, ImageFilterProfile> = {};
        if (p.serviceFilters && typeof p.serviceFilters === 'object') {
          for (const [domain, filt] of Object.entries(
            p.serviceFilters as Record<string, Partial<ImageFilterProfile>>,
          )) {
            if (!domain || !filt || typeof filt !== 'object') continue;
            const clamped = clampImageFilter(filt);
            if (!isDefaultFilter(clamped)) {
              cleanFilters[domain.toLowerCase()] = clamped;
            }
          }
        }

        const cleanPresets = sanitizeMultiViewPresets(p.multiViewPresets);
        const cleanExtraDomains = sanitizeExtraAllowedDomains(p.extraAllowedDomains);
        const cleanStartup = sanitizeStartupAction(
          p.startupAction,
          cleanPresets,
          Boolean(p.isKids),
        );
        const existing = this.data.profiles.find(
          (x) => x.name.toLowerCase() === cleanName.toLowerCase(),
        );
        if (existing) {
          existing.locale = normalizeLocale(p.locale, existing.locale);
          if (p.avatarColor !== undefined) {
            existing.avatarColor = sanitizeAvatarColor(
              p.avatarColor,
              this.data.profiles.indexOf(existing),
            );
          }
          if (p.avatarIcon !== undefined) {
            existing.avatarIcon = sanitizeAvatarIcon(p.avatarIcon);
          }
          if (isValidAvatarImageDataUrl(p.avatarImageDataUrl)) {
            existing.avatarImageDataUrl = p.avatarImageDataUrl;
          }
          existing.extraAllowedDomains = cleanExtraDomains;
          existing.startupAction = sanitizeStartupAction(
            p.startupAction,
            cleanPresets,
            existing.isKids,
          );
          existing.shortcuts = cleanShortcuts;
          existing.allowedDomains = computeAllowedDomains(
            cleanShortcuts,
            cleanExtraDomains,
          );
          existing.serviceFilters = cleanFilters;
          existing.multiViewPresets = cleanPresets;
        } else {
          this.data.profiles.push({
            id: crypto.randomUUID(),
            name: cleanName,
            isKids: Boolean(p.isKids),
            locale: normalizeLocale(p.locale, this.data.settings.locale),
            pinSalt: null,
            pinHash: null,
            avatarColor: sanitizeAvatarColor(p.avatarColor, this.data.profiles.length),
            avatarIcon: sanitizeAvatarIcon(p.avatarIcon),
            ...(isValidAvatarImageDataUrl(p.avatarImageDataUrl)
              ? { avatarImageDataUrl: p.avatarImageDataUrl }
              : {}),
            extraAllowedDomains: cleanExtraDomains,
            startupAction: cleanStartup,
            shortcuts: cleanShortcuts,
            allowedDomains: computeAllowedDomains(cleanShortcuts, cleanExtraDomains),
            serviceFilters: cleanFilters,
            multiViewPresets: cleanPresets,
          });
        }
        importedProfiles += 1;
      }
      this.save();
    }

    return { importedProfiles };
  }
}
