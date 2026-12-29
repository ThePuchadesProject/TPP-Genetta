import type {
  AppSettings,
  AppStatePayload,
  BlockedKidsPayload,
  CreateProfileInput,
  ProfileSummary,
  ServiceShortcut,
  WebStatePayload,
} from '../shared/types.js';

export interface GenettaApi {
  getState: () => Promise<AppStatePayload>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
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
  ) => Promise<{ ok: boolean; state: AppStatePayload }>;
  updateShortcuts: (
    profileId: string,
    shortcuts: ServiceShortcut[],
  ) => Promise<ProfileSummary | null>;
  openWeb: (url: string) => Promise<{ ok: boolean; isHttps?: boolean; error?: string }>;
  closeWeb: () => Promise<{ ok: boolean }>;
  navWeb: (
    action: 'back' | 'forward' | 'reload' | 'go',
    url?: string,
  ) => Promise<{ ok: boolean; isHttps?: boolean; error?: string }>;
  setWebBarVisible: (visible: boolean) => Promise<boolean>;
  toggleFullscreen: () => Promise<boolean>;
  onWebStateChanged: (cb: (state: WebStatePayload) => void) => () => void;
  onBlockedKids: (cb: (payload: BlockedKidsPayload) => void) => () => void;
}

declare global {
  interface Window {
    genetta: GenettaApi;
  }
}

export {};
