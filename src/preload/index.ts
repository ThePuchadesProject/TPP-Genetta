import { contextBridge, ipcRenderer } from 'electron';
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
  MediaControlAction,
  MultiViewLayout,
  MultiViewOverlayCorner,
  MultiViewOverlaySize,
  ProfileAvatarIcon,
  ServiceShortcut,
  UpdateProfileInput,
  UpdateStatePayload,
  WebStatePayload,
  YtChannelsStatePayload,
  YtFeedVideo,
} from '../shared/types.js';

contextBridge.exposeInMainWorld('genetta', {
  getState: () => ipcRenderer.invoke('app:get-state'),
  setIncognito: (enabled: boolean) => ipcRenderer.invoke('app:set-incognito', enabled),
  onAppStateChanged: (cb: (state: AppStatePayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: AppStatePayload) => cb(state);
    ipcRenderer.on('app:state-changed', listener);
    return () => ipcRenderer.removeListener('app:state-changed', listener);
  },
  updateSettings: (patch: Partial<AppSettings>) => ipcRenderer.invoke('settings:update', patch),
  exportBackup: () => ipcRenderer.invoke('settings:export-backup'),
  importBackup: () => ipcRenderer.invoke('settings:import-backup'),
  getProfileStorageInfo: (profileId: string) =>
    ipcRenderer.invoke('profile:get-storage-info', profileId),
  createProfile: (input: CreateProfileInput) => ipcRenderer.invoke('profile:create', input),
  verifyPin: (profileId: string, pin: string) =>
    ipcRenderer.invoke('profile:verify-pin', profileId, pin),
  selectProfile: (profileId: string | null, pin?: string) =>
    ipcRenderer.invoke('profile:select', profileId, pin),
  deleteProfile: (profileId: string, pin?: string) =>
    ipcRenderer.invoke('profile:delete', profileId, pin),
  importVpnConfig: () => ipcRenderer.invoke('vpn:import'),
  setVpnEnabled: (enabled: boolean) => ipcRenderer.invoke('vpn:set-enabled', enabled),
  removeVpnConfig: () => ipcRenderer.invoke('vpn:remove'),
  clearProfileCache: (profileId: string) =>
    ipcRenderer.invoke('profile:clear-cache', profileId),
  clearProfileData: (profileId: string) =>
    ipcRenderer.invoke('profile:clear-data', profileId),
  removeContinueWatching: (profileId: string, url: string) =>
    ipcRenderer.invoke('profile:remove-continue-watching', profileId, url),
  updateProfileLocale: (profileId: string, locale: LocaleCode) =>
    ipcRenderer.invoke('profile:update-locale', profileId, locale),
  updateProfileAppearance: (
    profileId: string,
    patch: { avatarColor?: string; avatarIcon?: ProfileAvatarIcon },
  ) => ipcRenderer.invoke('profile:update-appearance', profileId, patch),
  pickProfileAvatarImage: () => ipcRenderer.invoke('profile:pick-avatar-image'),
  updateProfile: (profileId: string, input: UpdateProfileInput) =>
    ipcRenderer.invoke('profile:update', profileId, input),
  reorderProfiles: (orderedIds: string[]) =>
    ipcRenderer.invoke('profile:reorder', orderedIds),
  updateShortcuts: (profileId: string, shortcuts: ServiceShortcut[]) =>
    ipcRenderer.invoke('profile:update-shortcuts', profileId, shortcuts),
  openWeb: (url: string, shortcutId?: string, resumeAtSec?: number, forceNewTab?: boolean) =>
    ipcRenderer.invoke('web:open', url, shortcutId, resumeAtSec, forceNewTab),
  duplicateSiteTab: () => ipcRenderer.invoke('web:duplicate-site-tab'),
  switchTab: (tabId: string) => ipcRenderer.invoke('web:switch-tab', tabId),
  closeTab: (tabId: string) => ipcRenderer.invoke('web:close-tab', tabId),
  controlTabMedia: (tabId: string, action: 'toggle-play' | 'toggle-mute') =>
    ipcRenderer.invoke('web:tab-media', tabId, action),
  closeWeb: () => ipcRenderer.invoke('web:close'),
  navWeb: (action: 'back' | 'forward' | 'reload' | 'go', url?: string) =>
    ipcRenderer.invoke('web:nav', action, url),
  setWebBarVisible: (visible: boolean) => ipcRenderer.invoke('web:set-bar-visible', visible),
  setWebBarFocus: (focused: boolean) => ipcRenderer.invoke('web:set-bar-focus', focused),
  onWebActivity: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('web:activity', listener);
    return () => ipcRenderer.removeListener('web:activity', listener);
  },
  setMediaPanelOpen: (open: boolean) => ipcRenderer.invoke('media:set-panel-open', open),
  setMultiViewLayout: (layout: MultiViewLayout) =>
    ipcRenderer.invoke('multiview:set-layout', layout),
  setMultiViewPanelOpen: (open: boolean) =>
    ipcRenderer.invoke('multiview:set-panel-open', open),
  assignMultiViewSlot: (slotIndex: number, tabId: string) =>
    ipcRenderer.invoke('multiview:assign-slot', slotIndex, tabId),
  swapMultiViewSlots: (a: number, b: number) =>
    ipcRenderer.invoke('multiview:swap-slots', a, b),
  soloMultiViewAudio: (targetTabId?: string) =>
    ipcRenderer.invoke('multiview:solo-audio', targetTabId),
  unmuteAllTabs: () => ipcRenderer.invoke('multiview:unmute-all'),
  pauseAllTabs: () => ipcRenderer.invoke('multiview:pause-all'),
  setMultiViewStyle: (patch: {
    backgroundColor?: string;
    gap?: number;
    overlayCorner?: MultiViewOverlayCorner;
    overlaySize?: MultiViewOverlaySize;
  }) => ipcRenderer.invoke('multiview:set-style', patch),
  saveMultiViewPreset: (name: string) =>
    ipcRenderer.invoke('multiview:save-preset', name),
  deleteMultiViewPreset: (presetId: string) =>
    ipcRenderer.invoke('multiview:delete-preset', presetId),
  launchMultiViewPreset: (presetId: string) =>
    ipcRenderer.invoke('multiview:launch-preset', presetId),
  setMediaFilter: (filter: Partial<ImageFilterProfile>) =>
    ipcRenderer.invoke('media:set-filter', filter),
  applyFilterToAllVisible: (filter: Partial<ImageFilterProfile>) =>
    ipcRenderer.invoke('media:apply-filter-all', filter),
  controlMedia: (action: MediaControlAction, value?: number) =>
    ipcRenderer.invoke('media:control', action, value),
  getMediaStats: () => ipcRenderer.invoke('media:get-stats'),
  setSleepTimer: (minutes: number | null) => ipcRenderer.invoke('media:set-sleep-timer', minutes),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
  setPipMode: (enabled: boolean) => ipcRenderer.invoke('window:set-pip', enabled),
  setKeyboardCapture: (enabled: boolean) =>
    ipcRenderer.invoke('keyboard:set-capture', enabled),
  onToggleSettings: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('app:toggle-settings', listener);
    return () => ipcRenderer.removeListener('app:toggle-settings', listener);
  },
  addToSteam: () => ipcRenderer.invoke('system:add-to-steam'),
  openIssuesPage: () => ipcRenderer.invoke('system:open-issues'),
  openExternalLink: (target: 'github' | 'linkedin' | 'website' | 'releases') =>
    ipcRenderer.invoke('system:open-external', target),
  quitApp: () => ipcRenderer.invoke('system:quit-app'),
  copyDiagnostics: () => ipcRenderer.invoke('system:copy-diagnostics'),
  getUpdateState: () => ipcRenderer.invoke('updater:get-state'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onUpdateStateChanged: (cb: (state: UpdateStatePayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: UpdateStatePayload) => cb(state);
    ipcRenderer.on('updater:state-changed', listener);
    return () => ipcRenderer.removeListener('updater:state-changed', listener);
  },
  onGamepadAction: (cb: (action: GamepadUiAction) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, action: GamepadUiAction) => cb(action);
    ipcRenderer.on('gamepad:action', listener);
    return () => ipcRenderer.removeListener('gamepad:action', listener);
  },
  onGamepadWebBarEnter: (cb: (dir: 'prev' | 'next') => void) => {
    const listener = (_event: Electron.IpcRendererEvent, dir: 'prev' | 'next') => cb(dir);
    ipcRenderer.on('gamepad:webbar-enter', listener);
    return () => ipcRenderer.removeListener('gamepad:webbar-enter', listener);
  },
  getGamepadInfo: () => ipcRenderer.invoke('gamepad:get-info'),
  setGamepadCapture: (enabled: boolean) => ipcRenderer.invoke('gamepad:set-capture', enabled),
  onGamepadLogicalButton: (
    cb: (payload: { button: LogicalButton; info: DetectedGamepadInfo }) => void,
  ) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: { button: LogicalButton; info: DetectedGamepadInfo },
    ) => cb(payload);
    ipcRenderer.on('gamepad:logical-button', listener);
    return () => ipcRenderer.removeListener('gamepad:logical-button', listener);
  },
  onWebStateChanged: (cb: (state: WebStatePayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: WebStatePayload) => cb(state);
    ipcRenderer.on('web:state-changed', listener);
    return () => ipcRenderer.removeListener('web:state-changed', listener);
  },
  onBlockedKids: (cb: (payload: BlockedKidsPayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: BlockedKidsPayload) => cb(payload);
    ipcRenderer.on('web:blocked-kids', listener);
    return () => ipcRenderer.removeListener('web:blocked-kids', listener);
  },
  getM3uState: () => ipcRenderer.invoke('m3u:get-state'),
  importM3uFile: () => ipcRenderer.invoke('m3u:import-file'),
  importM3uUrl: (url: string, name?: string) => ipcRenderer.invoke('m3u:import-url', url, name),
  refreshM3uPlaylist: (playlistId: string) => ipcRenderer.invoke('m3u:refresh-playlist', playlistId),
  removeM3uPlaylist: (playlistId: string) => ipcRenderer.invoke('m3u:remove-playlist', playlistId),
  updateM3uPlaylist: (playlistId: string, name: string, sourceUrl?: string) =>
    ipcRenderer.invoke('m3u:update-playlist', playlistId, name, sourceUrl),
  toggleM3uFavorite: (channelUrl: string) => ipcRenderer.invoke('m3u:toggle-favorite', channelUrl),
  fetchM3uResource: (url: string, responseType: 'text' | 'arraybuffer') =>
    ipcRenderer.invoke('m3u:fetch', url, responseType),
  setM3uPlaying: (playing: boolean) => ipcRenderer.invoke('m3u:set-playing', playing),
  setM3uActive: (active: boolean) => ipcRenderer.invoke('m3u:set-active', active),
  getM3uFilter: () => ipcRenderer.invoke('m3u:get-filter'),
  setM3uFilter: (filter: Partial<ImageFilterProfile>) =>
    ipcRenderer.invoke('m3u:set-filter', filter),
  pickLocalMediaFiles: () => ipcRenderer.invoke('local:pick-files'),
  pickLocalMediaFolder: () => ipcRenderer.invoke('local:pick-folder'),
  pickLocalSubtitle: () => ipcRenderer.invoke('local:pick-subtitle'),
  setLocalMediaPlaying: (playing: boolean) =>
    ipcRenderer.invoke('local:set-playing', playing),
  setLocalMediaActive: (active: boolean) =>
    ipcRenderer.invoke('local:set-active', active),
  getLocalMediaFilter: () => ipcRenderer.invoke('local:get-filter'),
  setLocalMediaFilter: (filter: Partial<ImageFilterProfile>) =>
    ipcRenderer.invoke('local:set-filter', filter),
  probeLocalMedia: (token: string, preferredLang?: string) =>
    ipcRenderer.invoke('local:probe-media', token, preferredLang),
  saveLocalMediaProgress: (token: string, positionSec: number, durationSec: number) =>
    ipcRenderer.invoke('local:save-progress', token, positionSec, durationSec),
  extractLocalSubtitle: (token: string, streamIndex: number) =>
    ipcRenderer.invoke('local:extract-subtitle', token, streamIndex),
  searchOnlineSubtitles: (payload: {
    token: string;
    query?: string;
    language?: string;
  }) => ipcRenderer.invoke('local:search-subtitles', payload),
  downloadOnlineSubtitle: (fileId: number) =>
    ipcRenderer.invoke('local:download-subtitle', fileId),
  saveLocalSubtitle: (payload: {
    token: string;
    rawText: string;
    language?: string;
  }) => ipcRenderer.invoke('local:save-subtitle', payload),
  openSubtitleWebSearch: (query: string, language?: string) =>
    ipcRenderer.invoke('local:open-subtitle-web-search', query, language),
  dismissGoogleLoginNotice: () => ipcRenderer.invoke('web:dismiss-google-notice'),
  openActiveTabExternal: () => ipcRenderer.invoke('web:open-active-external'),
  getChannelsState: () => ipcRenderer.invoke('channels:get-state'),
  addYtChannel: (input: string, group?: string, groupIds?: string[]) =>
    ipcRenderer.invoke('channels:add', input, group, groupIds),
  toggleActiveYtChannel: () => ipcRenderer.invoke('channels:toggle-active'),
  removeYtChannel: (channelId: string) =>
    ipcRenderer.invoke('channels:remove', channelId),
  updateYtChannelGroup: (channelId: string, group: string) =>
    ipcRenderer.invoke('channels:update-group', channelId, group),
  createYtGroup: (name: string) =>
    ipcRenderer.invoke('channels:create-group', name),
  renameYtGroup: (groupId: string, name: string) =>
    ipcRenderer.invoke('channels:rename-group', groupId, name),
  deleteYtGroup: (groupId: string) =>
    ipcRenderer.invoke('channels:delete-group', groupId),
  setYtGroupMembers: (groupId: string, channelIds: string[]) =>
    ipcRenderer.invoke('channels:set-group-members', groupId, channelIds),
  recordYtSearch: (query: string) =>
    ipcRenderer.invoke('channels:record-search', query),
  removeYtSearchItem: (query: string) =>
    ipcRenderer.invoke('channels:remove-search-item', query),
  clearYtSearchHistory: () =>
    ipcRenderer.invoke('channels:clear-search-history'),
  setYtHideShorts: (hideShorts: boolean) =>
    ipcRenderer.invoke('channels:set-hide-shorts', hideShorts),
  importYtSubscriptions: () => ipcRenderer.invoke('channels:import-file'),
  refreshYtChannels: () => ipcRenderer.invoke('channels:refresh'),
  toggleYtWatchLater: (video: YtFeedVideo) =>
    ipcRenderer.invoke('channels:toggle-watch-later', video),
  recordYtWatch: (video: YtFeedVideo) =>
    ipcRenderer.invoke('channels:record-watch', video),
  clearYtHistory: () => ipcRenderer.invoke('channels:clear-history'),
  removeYtHistoryItem: (videoId: string) =>
    ipcRenderer.invoke('channels:remove-history-item', videoId),
  dismissYtTip: () => ipcRenderer.invoke('web:dismiss-yt-tip'),
  toggleActiveYtWatchLater: () =>
    ipcRenderer.invoke('channels:toggle-active-video-watch-later'),
  addYtVideoWatchLater: (rawUrl: string) =>
    ipcRenderer.invoke('channels:add-video-watch-later', rawUrl),
  startChannelsQr: (labels: {
    title: string;
    subtitle: string;
    tabChannel: string;
    tabVideo: string;
    tabImport: string;
    channelPlaceholder: string;
    groupLabel: string;
    addBtn: string;
    videoPlaceholder: string;
    watchLaterBtn: string;
    playNowBtn: string;
    importHint: string;
    importBtn: string;
    groups: Array<{ id: string; label: string }>;
  }) => ipcRenderer.invoke('channels:start-qr', labels),
  stopChannelsQr: () => ipcRenderer.invoke('channels:stop-qr'),
  onChannelsStateChanged: (cb: (state: YtChannelsStatePayload) => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      state: YtChannelsStatePayload,
    ) => cb(state);
    ipcRenderer.on('channels:state-changed', listener);
    return () => ipcRenderer.removeListener('channels:state-changed', listener);
  },
  onChannelsActionToast: (
    cb: (payload: {
      kind: 'followed' | 'unfollowed' | 'saved-watch-later' | 'removed-watch-later';
    }) => void,
  ) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: {
        kind: 'followed' | 'unfollowed' | 'saved-watch-later' | 'removed-watch-later';
      },
    ) => cb(payload);
    ipcRenderer.on('channels:action-toast', listener);
    return () => ipcRenderer.removeListener('channels:action-toast', listener);
  },
  onSleepTimerFired: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('media:sleep-fired', listener);
    return () => ipcRenderer.removeListener('media:sleep-fired', listener);
  },
});
