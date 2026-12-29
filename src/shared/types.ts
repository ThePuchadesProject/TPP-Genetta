export type LocaleCode =
  | 'es'
  | 'ca-valencia'
  | 'ca'
  | 'en'
  | 'fr'
  | 'de'
  | 'it'
  | 'pt'
  | 'ja';

export type RegionCode =
  | 'global'
  | 'es'
  | 'en'
  | 'fr'
  | 'de'
  | 'it'
  | 'pt'
  | 'ja';

export type ServiceCategory =
  | 'movies'
  | 'live'
  | 'sports'
  | 'anime'
  | 'music'
  | 'selfhosted'
  | 'custom';

export type TextSize = 'small' | 'normal' | 'large' | 'xlarge';

export type ThemeMode = 'dark' | 'light';

export type VideoDecodeMode = 'hardware' | 'software';

export type GamepadUiAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'confirm'
  | 'back'
  | 'prev-tab'
  | 'next-tab'
  | 'menu'
  | 'keyboard';

export interface ServiceShortcut {
  id: string;
  name: string;
  url: string;
  category: ServiceCategory;
  accentColor: string;
  isCustom?: boolean;
  iconDataUrl?: string;
}

export interface CatalogEntry {
  id: string;
  name: string;
  url: string;
  category: Exclude<ServiceCategory, 'custom'>;
  accentColor: string;
  regions: RegionCode[];
  highlightLocales?: LocaleCode[];
  needsUserUrl?: boolean;
}

export interface ProfileSummary {
  id: string;
  name: string;
  isKids: boolean;
  hasPin: boolean;
  shortcuts: ServiceShortcut[];
  allowedDomains: string[];
  locale: LocaleCode;
}

export interface AppSettings {
  locale: LocaleCode;
  onboardingCompleted: boolean;
  textSize: TextSize;
  theme: ThemeMode;
  animationsEnabled: boolean;
  videoDecodeMode: VideoDecodeMode;
}

export interface WidevineStatusInfo {
  state: string;
  version?: string;
  message?: string;
}

export interface AppStatePayload {
  settings: AppSettings;
  profiles: ProfileSummary[];
  activeProfileId: string | null;
  versions: {
    app: string;
    electron: string;
    chrome: string;
    node: string;
  };
  widevineStatus: WidevineStatusInfo;
  gpuFeatureStatus: Record<string, string>;
  isSteamOS: boolean;
  isAddedToSteam: boolean;
}

export interface WebTabInfo {
  id: string;
  shortcutId?: string;
  title: string;
  url: string;
  isHttps: boolean;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
}

export interface WebStatePayload {
  visible: boolean;
  tabs: WebTabInfo[];
  activeTabId: string | null;
  maxTabs: number;
  barVisible: boolean;
  isFullscreen: boolean;
  warning: 'http' | null;
}

export interface CreateProfileInput {
  name: string;
  locale: LocaleCode;
  isKids: boolean;
  pin?: string;
  shortcuts: ServiceShortcut[];
}

export interface UrlValidationResult {
  ok: boolean;
  url?: string;
  isHttps?: boolean;
  error?: 'invalid' | 'protocol';
}

export interface BlockedKidsPayload {
  url: string;
  domain: string;
}
