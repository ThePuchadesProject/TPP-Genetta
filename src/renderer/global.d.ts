import type {
  AppSettings,
  AppStatePayload,
  BlockedKidsPayload,
  CreateProfileInput,
  DetectedGamepadInfo,
  GamepadUiAction,
  ImageFilterProfile,
  LocaleCode,
  LogicalButton,
  M3uFetchResponse,
  M3uPlaylist,
  M3uStatePayload,
  MediaControlAction,
  MultiViewLayout,
  MultiViewOverlayCorner,
  MultiViewOverlaySize,
  ProfileAvatarIcon,
  ProfileSummary,
  ProfileStorageInfo,
  ServiceShortcut,
  UpdateProfileInput,
  UpdateStatePayload,
  VideoStatsPayload,
  WebStatePayload,
} from '../shared/types.js';

export interface GenettaApi {
  getState: () => Promise<AppStatePayload>;
  setIncognito: (enabled: boolean) => Promise<AppStatePayload>;
  onAppStateChanged: (cb: (state: AppStatePayload) => void) => () => void;
  updateSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  exportBackup: () => Promise<{ ok: boolean; canceled?: boolean; error?: string }>;
  importBackup: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    importedProfiles?: number;
    error?: string;
    state?: AppStatePayload;
  }>;
  getProfileStorageInfo: (profileId: string) => Promise<ProfileStorageInfo>;
  createProfile: (input: CreateProfileInput) => Promise<{
    profile: ProfileSummary;
    state: AppStatePayload;
  }>;
  verifyPin: (profileId: string, pin: string) => Promise<boolean>;
  selectProfile: (
    profileId: string | null,
    pin?: string,
  ) => Promise<{ ok: boolean; error?: string; state?: AppStatePayload }>;
  deleteProfile: (
    profileId: string,
    pin?: string,
  ) => Promise<{ ok: boolean; error?: string; state?: AppStatePayload }>;
  importVpnConfig: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    error?: string;
    state?: AppStatePayload;
  }>;
  setVpnEnabled: (enabled: boolean) => Promise<{
    ok: boolean;
    error?: string;
    state?: AppStatePayload;
  }>;
  removeVpnConfig: () => Promise<{
    ok: boolean;
    error?: string;
    state?: AppStatePayload;
  }>;
  clearProfileCache: (profileId: string) => Promise<{ ok: boolean }>;
  clearProfileData: (profileId: string) => Promise<{ ok: boolean }>;
  removeContinueWatching: (
    profileId: string,
    url: string,
  ) => Promise<ProfileSummary | null>;
  updateProfileLocale: (
    profileId: string,
    locale: LocaleCode,
  ) => Promise<ProfileSummary | null>;
  updateProfileAppearance: (
    profileId: string,
    patch: { avatarColor?: string; avatarIcon?: ProfileAvatarIcon },
  ) => Promise<ProfileSummary | null>;
  pickProfileAvatarImage: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    dataUrl?: string;
    error?: string;
  }>;
  updateProfile: (
    profileId: string,
    input: UpdateProfileInput,
  ) => Promise<{
    ok: boolean;
    error?: string;
    profile?: ProfileSummary;
    state?: AppStatePayload;
  }>;
  reorderProfiles: (
    orderedIds: string[],
  ) => Promise<{ ok: boolean; state?: AppStatePayload }>;
  updateShortcuts: (
    profileId: string,
    shortcuts: ServiceShortcut[],
  ) => Promise<ProfileSummary | null>;
  openWeb: (
    url: string,
    shortcutId?: string,
    resumeAtSec?: number,
    forceNewTab?: boolean,
  ) => Promise<{ ok: boolean; isHttps?: boolean; error?: string }>;
  duplicateSiteTab: () => Promise<{ ok: boolean; error?: string }>;
  switchTab: (tabId: string) => Promise<{ ok: boolean }>;
  closeTab: (tabId: string) => Promise<{ ok: boolean }>;
  controlTabMedia: (
    tabId: string,
    action: 'toggle-play' | 'toggle-mute',
  ) => Promise<boolean>;
  closeWeb: () => Promise<{ ok: boolean }>;
  navWeb: (
    action: 'back' | 'forward' | 'reload' | 'go',
    url?: string,
  ) => Promise<{ ok: boolean; isHttps?: boolean; error?: string }>;
  setWebBarVisible: (visible: boolean) => Promise<boolean>;
  setWebBarFocus: (focused: boolean) => Promise<boolean>;
  onWebActivity: (cb: () => void) => () => void;
  setMediaPanelOpen: (open: boolean) => Promise<boolean>;
  setMultiViewLayout: (layout: MultiViewLayout) => Promise<boolean>;
  setMultiViewPanelOpen: (open: boolean) => Promise<boolean>;
  assignMultiViewSlot: (slotIndex: number, tabId: string) => Promise<boolean>;
  swapMultiViewSlots: (a: number, b: number) => Promise<boolean>;
  soloMultiViewAudio: (targetTabId?: string) => Promise<boolean>;
  unmuteAllTabs: () => Promise<boolean>;
  pauseAllTabs: () => Promise<boolean>;
  setMultiViewStyle: (patch: {
    backgroundColor?: string;
    gap?: number;
    overlayCorner?: MultiViewOverlayCorner;
    overlaySize?: MultiViewOverlaySize;
  }) => Promise<boolean>;
  saveMultiViewPreset: (
    name: string,
  ) => Promise<{ ok: boolean; error?: string; profile?: ProfileSummary }>;
  deleteMultiViewPreset: (
    presetId: string,
  ) => Promise<{ ok: boolean; profile?: ProfileSummary }>;
  launchMultiViewPreset: (
    presetId: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  setMediaFilter: (filter: Partial<ImageFilterProfile>) => Promise<ImageFilterProfile>;
  applyFilterToAllVisible: (
    filter: Partial<ImageFilterProfile>,
  ) => Promise<ImageFilterProfile>;
  controlMedia: (action: MediaControlAction, value?: number) => Promise<boolean>;
  getMediaStats: () => Promise<VideoStatsPayload>;
  setSleepTimer: (minutes: number | null) => Promise<number | null>;
  toggleFullscreen: () => Promise<boolean>;
  setPipMode: (enabled: boolean) => Promise<boolean>;
  setKeyboardCapture: (enabled: boolean) => Promise<void>;
  onToggleSettings: (cb: () => void) => () => void;
  addToSteam: () => Promise<{
    ok: boolean;
    error?: string;
    appId?: number;
    alreadyAdded?: boolean;
  }>;
  openIssuesPage: () => Promise<boolean>;
  openExternalLink: (target: 'github' | 'linkedin' | 'website' | 'releases') => Promise<boolean>;
  quitApp: () => Promise<boolean>;
  copyDiagnostics: () => Promise<boolean>;
  getUpdateState: () => Promise<UpdateStatePayload | null>;
  checkForUpdates: () => Promise<UpdateStatePayload | null>;
  installUpdate: () => Promise<UpdateStatePayload | null>;
  onUpdateStateChanged: (cb: (state: UpdateStatePayload) => void) => () => void;
  onGamepadAction: (cb: (action: GamepadUiAction) => void) => () => void;
  onGamepadWebBarEnter: (cb: (dir: 'prev' | 'next') => void) => () => void;
  getGamepadInfo: () => Promise<DetectedGamepadInfo>;
  setGamepadCapture: (enabled: boolean) => Promise<void>;
  onGamepadLogicalButton: (
    cb: (payload: { button: LogicalButton; info: DetectedGamepadInfo }) => void,
  ) => () => void;
  onWebStateChanged: (cb: (state: WebStatePayload) => void) => () => void;
  onBlockedKids: (cb: (payload: BlockedKidsPayload) => void) => () => void;
  getM3uState: () => Promise<M3uStatePayload>;
  importM3uFile: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    playlist?: M3uPlaylist;
    state?: M3uStatePayload;
    error?: string;
  }>;
  importM3uUrl: (
    url: string,
    name?: string,
  ) => Promise<{
    ok: boolean;
    playlist?: M3uPlaylist;
    state?: M3uStatePayload;
    error?: string;
  }>;
  refreshM3uPlaylist: (playlistId: string) => Promise<{
    ok: boolean;
    state?: M3uStatePayload;
    error?: string;
  }>;
  removeM3uPlaylist: (playlistId: string) => Promise<{
    ok: boolean;
    state: M3uStatePayload;
  }>;
  updateM3uPlaylist: (
    playlistId: string,
    name: string,
    sourceUrl?: string,
  ) => Promise<{
    ok: boolean;
    state?: M3uStatePayload;
    error?: string;
  }>;
  toggleM3uFavorite: (channelUrl: string) => Promise<{
    ok: boolean;
    state: M3uStatePayload;
  }>;
  fetchM3uResource: (
    url: string,
    responseType: 'text' | 'arraybuffer',
  ) => Promise<M3uFetchResponse>;
  setM3uPlaying: (playing: boolean) => Promise<void>;
  setM3uActive: (active: boolean) => Promise<void>;
  getM3uFilter: () => Promise<ImageFilterProfile>;
  setM3uFilter: (filter: Partial<ImageFilterProfile>) => Promise<ImageFilterProfile>;
  onSleepTimerFired: (cb: () => void) => () => void;
}

declare global {
  interface Window {
    genetta: GenettaApi;
  }
}

export {};
