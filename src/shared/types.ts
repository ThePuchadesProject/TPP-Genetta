export type LocaleCode =
  | 'es'
  | 'ca-valencia'
  | 'ca'
  | 'eu'
  | 'gl'
  | 'en-US'
  | 'en-GB'
  | 'fr'
  | 'de'
  | 'it'
  | 'pt'
  | 'pt-BR'
  | 'nl'
  | 'ja'
  | 'ko'
  | 'zh-CN'
  | 'pl'
  | 'ar'
  | 'ru'
  | 'tr';

export type RegionCode =
  | 'global'
  | 'es'
  | 'en-US'
  | 'en-GB'
  | 'fr'
  | 'de'
  | 'it'
  | 'pt'
  | 'pt-BR'
  | 'nl'
  | 'ja'
  | 'ko'
  | 'zh-CN'
  | 'pl'
  | 'ar'
  | 'ru'
  | 'tr';

export type ServiceCategory =
  | 'movies'
  | 'live'
  | 'sports'
  | 'anime'
  | 'music'
  | 'selfhosted'
  | 'custom';

export type TextSize = 'small' | 'normal' | 'large' | 'xlarge';

export type UiScaleMode = 'auto' | 'deck' | 'tv-1080' | 'tv-4k';

export type ProfileAvatarIcon =
  | 'initials'
  | 'tv'
  | 'film'
  | 'gamepad'
  | 'music'
  | 'bolt'
  | 'star'
  | 'smile';

export const PROFILE_AVATAR_COLORS: readonly string[] = [
  '#E14C79',
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#EF4444',
];

export const PROFILE_AVATAR_ICONS: readonly ProfileAvatarIcon[] = [
  'initials',
  'tv',
  'film',
  'gamepad',
  'music',
  'bolt',
  'star',
  'smile',
];

export type ThemeMode = 'dark' | 'oled' | 'light';

export type AccentPreset =
  | 'raspberry'
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'violet'
  | 'cyan'
  | 'cinema';

export const ACCENT_PRESETS: ReadonlyArray<{
  id: AccentPreset;
  color: string;
  hover: string;
  inkDark: string;
  inkLight: string;
}> = [
  { id: 'raspberry', color: '#E14C79', hover: '#EA648C', inkDark: '#E14C79', inkLight: '#A6264E' },
  { id: 'blue', color: '#3B82F6', hover: '#60A5FA', inkDark: '#60A5FA', inkLight: '#1D4ED8' },
  { id: 'emerald', color: '#10B981', hover: '#34D399', inkDark: '#34D399', inkLight: '#047857' },
  { id: 'amber', color: '#F59E0B', hover: '#FBBF24', inkDark: '#FBBF24', inkLight: '#B45309' },
  { id: 'violet', color: '#8B5CF6', hover: '#A78BFA', inkDark: '#A78BFA', inkLight: '#6D28D9' },
  { id: 'cyan', color: '#06B6D4', hover: '#22D3EE', inkDark: '#22D3EE', inkLight: '#0E7490' },
  { id: 'cinema', color: '#EF4444', hover: '#F87171', inkDark: '#F87171', inkLight: '#B91C1C' },
];

export type HomeLayoutMode = 'list' | 'grid';

export type ProfileStartupAction =
  | { type: 'home' }
  | { type: 'livetv' }
  | { type: 'preset'; presetId: string };

export type VideoDecodeMode = 'hardware' | 'software';

export type MaxTabsOption = 4 | 6 | 8 | 12;

export const MAX_TABS_OPTIONS: readonly MaxTabsOption[] = [4, 6, 8, 12];

export type VideoFitMode = 'contain' | 'cover' | 'zoom219' | 'fill';

export type ImageFilterProfile = {
  brightness: number;
  contrast: number;
  saturate: number;
  sharpness: number;
  gamma: number;
  warmth: number;
  blackLift: number;
  fitMode: VideoFitMode;
}

export const DEFAULT_IMAGE_FILTER: ImageFilterProfile = {
  brightness: 1,
  contrast: 1,
  saturate: 1,
  sharpness: 0,
  gamma: 1,
  warmth: 0,
  blackLift: 0,
  fitMode: 'contain',
};

export const IMAGE_FILTER_PRESETS: ReadonlyArray<{
  id: 'standard' | 'cinema' | 'sports' | 'anime' | 'night' | 'darkLift' | 'vivid' | 'documentary';
  filter: ImageFilterProfile;
}> = [
  {
    id: 'standard',
    filter: { brightness: 1, contrast: 1, saturate: 1, sharpness: 0, gamma: 1, warmth: 0, blackLift: 0, fitMode: 'contain' },
  },
  {
    id: 'cinema',
    filter: { brightness: 0.98, contrast: 1.1, saturate: 1.05, sharpness: 0.15, gamma: 1.04, warmth: 0.12, blackLift: 0.04, fitMode: 'contain' },
  },
  {
    id: 'sports',
    filter: { brightness: 1.04, contrast: 1.08, saturate: 1.22, sharpness: 0.35, gamma: 1, warmth: 0, blackLift: 0, fitMode: 'contain' },
  },
  {
    id: 'anime',
    filter: { brightness: 1.02, contrast: 1.12, saturate: 1.28, sharpness: 0.25, gamma: 1, warmth: 0, blackLift: 0, fitMode: 'contain' },
  },
  {
    id: 'night',
    filter: { brightness: 0.88, contrast: 0.96, saturate: 0.92, sharpness: 0, gamma: 1.05, warmth: 0.45, blackLift: 0.06, fitMode: 'contain' },
  },
  {
    id: 'darkLift',
    filter: { brightness: 1.02, contrast: 1.04, saturate: 1, sharpness: 0.1, gamma: 1.2, warmth: 0, blackLift: 0.14, fitMode: 'contain' },
  },
  {
    id: 'vivid',
    filter: { brightness: 1.05, contrast: 1.14, saturate: 1.38, sharpness: 0.3, gamma: 0.98, warmth: 0.04, blackLift: 0, fitMode: 'contain' },
  },
  {
    id: 'documentary',
    filter: { brightness: 1, contrast: 1.06, saturate: 0.94, sharpness: 0.28, gamma: 1.02, warmth: 0.08, blackLift: 0.03, fitMode: 'contain' },
  },
];

export type MediaControlAction =
  | 'toggle-play'
  | 'pause'
  | 'seek-back'
  | 'seek-forward'
  | 'toggle-mute'
  | 'set-volume'
  | 'set-rate';

export type LogicalButton =
  | 'a'
  | 'b'
  | 'x'
  | 'y'
  | 'lb'
  | 'rb'
  | 'view'
  | 'menu'
  | 'l3'
  | 'r3';

export type ControllerStyle = 'steamdeck' | 'xbox' | 'playstation' | 'nintendo';

export type GamepadBindings = {
  ui: {
    confirm: LogicalButton;
    back: LogicalButton;
    menu: LogicalButton;
  };
  web: {
    click: LogicalButton;
    back: LogicalButton;
    playPause: LogicalButton;
    togglePanel: LogicalButton;
    prevTab: LogicalButton;
    nextTab: LogicalButton;
    fullscreen: LogicalButton;
    togglePip: LogicalButton;
    home: LogicalButton;
  };
}

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  ui: {
    confirm: 'a',
    back: 'b',
    menu: 'menu',
  },
  web: {
    click: 'a',
    back: 'b',
    playPause: 'x',
    togglePanel: 'y',
    prevTab: 'lb',
    nextTab: 'rb',
    fullscreen: 'view',
    togglePip: 'r3',
    home: 'menu',
  },
};

export type KeyboardShortcuts = {
  fullscreen: string;
  togglePanel: string;
  togglePip: string;
  playPause: string;
  home: string;
  prevTab: string;
  nextTab: string;
  settings: string;
}

export const DEFAULT_KEYBOARD_SHORTCUTS: KeyboardShortcuts = {
  fullscreen: 'F11',
  togglePanel: 'Alt+P',
  togglePip: 'Alt+I',
  playPause: 'Alt+Space',
  home: 'Alt+H',
  prevTab: 'Alt+ArrowLeft',
  nextTab: 'Alt+ArrowRight',
  settings: 'Control+,',
};

export type GamepadSettings = {
  bindings: GamepadBindings;
  cursorSpeed: number;
}

export type DetectedGamepadInfo = {
  connected: boolean;
  style: ControllerStyle;
  name: string | null;
}

export type VideoStatsPayload = {
  hasVideo: boolean;
  hasMedia: boolean;
  paused: boolean;
  muted: boolean;
  volume: number;
  playbackRate: number;
  width: number;
  height: number;
  fps: number | null;
  suggestedHz: number | null;
  suggestedHzOptions: number[];
  totalFrames: number;
  droppedFrames: number;
  decodeMode: VideoDecodeMode;
  currentTime: number;
  duration: number;
}

export type GamepadUiAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'confirm'
  | 'back'
  | 'prev-tab'
  | 'next-tab'
  | 'toggle-panel'
  | 'menu';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'verifying'
  | 'installing'
  | 'error';

export type UpdateStatePayload = {
  status: UpdateStatus;
  currentVersion: string;
  latestVersion?: string;
  releaseNotes?: string;
  isSecurityUpdate?: boolean;
  progressPercent?: number;
  error?: string;
  cooldownUntil: number;
  canAutoInstall: boolean;
}

export type ServiceShortcut = {
  id: string;
  name: string;
  url: string;
  category: ServiceCategory;
  accentColor: string;
  isCustom?: boolean;
  isFavorite?: boolean;
  iconDataUrl?: string;
}

export type CatalogEntry = {
  id: string;
  name: string;
  url: string;
  category: Exclude<ServiceCategory, 'custom'>;
  accentColor: string;
  regions: RegionCode[];
  highlightLocales?: LocaleCode[];
  needsUserUrl?: boolean;
}

export type ContinueWatchingItem = {
  url: string;
  title: string;
  domain: string;
  positionSec: number;
  durationSec: number;
  updatedAt: number;
}

export type MultiViewPreset = {
  id: string;
  name: string;
  layout: MultiViewLayout;
  urls: string[];
  titles?: string[];
  backgroundColor?: string;
  gap?: number;
  overlayCorner?: MultiViewOverlayCorner;
  overlaySize?: MultiViewOverlaySize;
}

export type ProfileSummary = {
  id: string;
  name: string;
  isKids: boolean;
  hasPin: boolean;
  avatarColor: string;
  avatarIcon: ProfileAvatarIcon;
  avatarImageDataUrl?: string;
  shortcuts: ServiceShortcut[];
  allowedDomains: string[];
  extraAllowedDomains: string[];
  startupAction: ProfileStartupAction;
  locale: LocaleCode;
  continueWatching: ContinueWatchingItem[];
  multiViewPresets: MultiViewPreset[];
}

export type AppSettings = {
  locale: LocaleCode;
  onboardingCompleted: boolean;
  homeTourCompleted: boolean;
  textSize: TextSize;
  uiScale: UiScaleMode;
  theme: ThemeMode;
  accentPreset: AccentPreset;
  homeLayout: HomeLayoutMode;
  showClock: boolean;
  ytTipDismissed?: boolean;
  autoLoginProfileId: string | null;
  animationsEnabled: boolean;
  preventSleepDuringPlayback: boolean;
  blockTrackers: boolean;
  restoreTabsOnStartup: boolean;
  maxTabs: MaxTabsOption;
  videoDecodeMode: VideoDecodeMode;
  autoCheckUpdates: boolean;
  openSubtitlesApiKey: string;
  multiViewBgColor: string;
  multiViewGap: number;
  multiViewOverlayCorner: MultiViewOverlayCorner;
  multiViewOverlaySize: MultiViewOverlaySize;
  gamepad: GamepadSettings;
  shortcuts: KeyboardShortcuts;
}

export type VpnStatus =
  | 'unconfigured'
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'killswitch-error';

export type ProfileVpnInfo = {
  configured: boolean;
  enabled: boolean;
  status: VpnStatus;
  endpoint?: string;
  address?: string;
  error?: string;
  binaryAvailable: boolean;
  pinProtected: boolean;
}

export type ProfileStorageInfo = {
  shortcutsCount: number;
  filtersCount: number;
  continueWatchingCount: number;
  vpnConfigured: boolean;
  vpnPinProtected: boolean;
  partitionBytes: number;
}

export type WidevineStatusInfo = {
  state: string;
  version?: string;
  message?: string;
}

export type AppStatePayload = {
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
  isGamingMode: boolean;
  isAddedToSteam: boolean;
  isIncognito: boolean;
  blockedRequestsCount: number;
  vpn: ProfileVpnInfo;
}

export type TabMediaProgress = {
  currentTime: number;
  duration: number;
  paused: boolean;
  isLive: boolean;
}

export type WebTabInfo = {
  id: string;
  shortcutId?: string;
  title: string;
  url: string;
  isHttps: boolean;
  isLoading: boolean;
  isAudible: boolean;
  isMuted: boolean;
  hasPlayedMedia: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  mediaProgress?: TabMediaProgress | null;
}

export type MultiViewOverlayCorner =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

export type MultiViewOverlaySize = 'small' | 'medium' | 'large';

export type MultiViewLayout =
  | 'single'
  | 'split-h'
  | 'split-h-16x9'
  | 'split-h-70-30'
  | 'split-h-30-70'
  | 'split-h-16x9-70-30'
  | 'split-h-16x9-30-70'
  | 'split-v'
  | 'split-v-70-30'
  | 'triple-cols'
  | 'triple-16x9'
  | 'focus-side'
  | 'focus-bottom'
  | 'quad'
  | 'pip-overlay'
  | 'pip-overlay-2';

export type MultiViewSlotRect = {
  slotIndex: number;
  tabId: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  isOverlay?: boolean;
}

export type MultiViewState = {
  layout: MultiViewLayout;
  panelOpen: boolean;
  backgroundColor: string;
  gap: number;
  overlayCorner: MultiViewOverlayCorner;
  overlaySize: MultiViewOverlaySize;
  slots: MultiViewSlotRect[];
}

export type WebStatePayload = {
  visible: boolean;
  tabs: WebTabInfo[];
  activeTabId: string | null;
  maxTabs: number;
  barVisible: boolean;
  isFullscreen: boolean;
  isPip: boolean;
  isGamingMode: boolean;
  isIncognito: boolean;
  vpnStatus: VpnStatus;
  warning: 'http' | null;
  panelOpen: boolean;
  webBarFocused: boolean;
  sleepTimerEndsAt: number | null;
  activeDomain: string | null;
  activeFilter: ImageFilterProfile;
  multiView: MultiViewState;
  blockedRequestsCount: number;
  shieldEnabled: boolean;
  googleLoginBlocked: boolean;
  activeYtChannel: ActiveYouTubeChannelInfo | null;
  activeYtVideo: ActiveYouTubeVideoInfo | null;
  showYtTipBanner: boolean;
}

export const DEFAULT_CHANNEL_GROUP_IDS = [
  'gaming',
  'tech',
  'sports',
  'music',
  'cinema',
  'science',
  'news',
  'comedy',
] as const;

export type DefaultChannelGroupId = (typeof DEFAULT_CHANNEL_GROUP_IDS)[number];

export type ActiveYouTubeVideoInfo = {
  videoId: string;
  channelId: string;
  channelTitle: string;
  title: string;
  isWatchLater: boolean;
}

export type QrCompanionSessionInfo = {
  url: string;
  qrSvg: string;
  expiresAt: number;
}

export type YtGroup = {
  id: string;
  name: string;
};

export type YtChannel = {
  channelId: string;
  title: string;
  group: string;
  groupIds: string[];
  avatarUrl?: string;
  addedAt: number;
  watchCount: number;
  lastWatchedAt?: number;
};

export type YtFeedVideo = {
  videoId: string;
  channelId: string;
  channelTitle: string;
  title: string;
  publishedAt: number;
  thumbnailUrl: string;
  watchUrl: string;
  views?: number;
};

export type YtHistoryEntry = {
  videoId: string;
  channelId: string;
  channelTitle: string;
  channelAvatarUrl?: string;
  title: string;
  thumbnailUrl: string;
  watchUrl: string;
  watchedAt: number;
};

export type YtChannelsStatePayload = {
  channels: YtChannel[];
  groups: YtGroup[];
  videos: YtFeedVideo[];
  watchLater: YtFeedVideo[];
  history: YtHistoryEntry[];
  searchHistory: string[];
  hideShorts: boolean;
  lastRefreshedAt: number | null;
};

export type ActiveYouTubeChannelInfo = {
  channelId: string;
  title: string;
  isFollowed: boolean;
}

export type CreateProfileInput = {
  name: string;
  locale: LocaleCode;
  isKids: boolean;
  pin?: string;
  avatarColor?: string;
  avatarIcon?: ProfileAvatarIcon;
  avatarImageDataUrl?: string;
  shortcuts: ServiceShortcut[];
}

export type UpdateProfileInput = {
  name?: string;
  locale?: LocaleCode;
  avatarColor?: string;
  avatarIcon?: ProfileAvatarIcon;
  avatarImageDataUrl?: string | null;
  isKids?: boolean;
  extraAllowedDomains?: string[];
  startupAction?: ProfileStartupAction;
  currentPin?: string;
  newPin?: string | null;
}

export type UrlValidationResult = {
  ok: boolean;
  url?: string;
  isHttps?: boolean;
  error?: 'invalid' | 'protocol';
}

export type BlockedKidsPayload = {
  url: string;
  domain: string;
}

export type M3uChannel = {
  id: string;
  name: string;
  url: string;
  group: string;
  tvgId?: string;
}

export type M3uPlaylist = {
  id: string;
  name: string;
  sourceType: 'file' | 'url';
  sourceUrl?: string;
  updatedAt: number;
  channels: M3uChannel[];
}

export type M3uStatePayload = {
  playlists: M3uPlaylist[];
  favoriteUrls: string[];
}

export type M3uFetchResponse = {
  ok: boolean;
  status: number;
  url: string;
  text?: string;
  buffer?: Uint8Array;
  error?: string;
}

export type LocalMediaItem = {
  id: string;
  name: string;
  ext: string;
  kind: 'video' | 'audio';
  mediaUrl: string;
  sizeBytes: number;
  autoSubtitleName?: string;
  autoSubtitleVtt?: string;
}

export type LocalEmbeddedAudioTrack = {
  streamIndex: number;
  audioOrder: number;
  codec: string;
  language: string;
  title: string;
  channels: number;
  isDefault: boolean;
  chromiumSupported: boolean;
}

export type LocalEmbeddedSubtitleTrack = {
  streamIndex: number;
  subOrder: number;
  codec: string;
  language: string;
  title: string;
  isDefault: boolean;
  isForced: boolean;
  extractable: boolean;
}

export type LocalMediaProbeResult = {
  ffprobeAvailable: boolean;
  audioTracks: LocalEmbeddedAudioTrack[];
  subtitleTracks: LocalEmbeddedSubtitleTrack[];
}

export type ParsedMediaQuery = {
  query: string;
  year?: number;
  season?: number;
  episode?: number;
  isEpisode: boolean;
}

export type OnlineSubtitleResult = {
  fileId: number;
  fileName: string;
  release: string;
  language: string;
  downloadCount: number;
  hashMatch: boolean;
  hearingImpaired: boolean;
  fps: number | null;
}
