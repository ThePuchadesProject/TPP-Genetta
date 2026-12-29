import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AppSettings,
  CreateProfileInput,
  LocaleCode,
  ProfileSummary,
  ServiceShortcut,
  ThemeMode,
  UiScale,
  VideoDecodeMode,
} from '../shared/types.js';
import {
  deriveAllowedDomainsFromUrls,
  hashPin,
  validateServiceUrl,
  verifyPin,
} from './security.js';

interface StoredProfile {
  id: string;
  name: string;
  isKids: boolean;
  locale: LocaleCode;
  pinSalt: string | null;
  pinHash: string | null;
  shortcuts: ServiceShortcut[];
  allowedDomains: string[];
}

interface StoreFile {
  version: 1;
  settings: AppSettings;
  profiles: StoredProfile[];
}

const DEFAULT_SETTINGS: AppSettings = {
  locale: 'en',
  onboardingCompleted: false,
  uiScale: 'deck',
  theme: 'dark',
  animationsEnabled: true,
  videoDecodeMode: 'hardware',
};

const VALID_LOCALES = new Set<LocaleCode>([
  'es',
  'ca-valencia',
  'ca',
  'en',
  'fr',
  'de',
  'it',
  'pt',
  'ja',
]);

const VALID_SCALES = new Set<UiScale>(['deck', 'tv-1080', 'tv-4k']);
const VALID_THEMES = new Set<ThemeMode>(['dark', 'light']);
const VALID_DECODE = new Set<VideoDecodeMode>(['hardware', 'software']);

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
  return {
    id: profile.id,
    name: profile.name,
    isKids: profile.isKids,
    hasPin: Boolean(profile.pinHash && profile.pinSalt),
    shortcuts: profile.shortcuts,
    allowedDomains: profile.allowedDomains,
    locale: profile.locale,
  };
}

export class GenettaStore {
  private readonly filePath: string;
  private data: StoreFile;

  constructor(userDataDir: string) {
    this.filePath = getStorePath(userDataDir);
    this.data = this.load();
  }

  private load(): StoreFile {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreFile>;
      const profiles = Array.isArray(parsed.profiles) ? parsed.profiles : [];
      const settings: AppSettings = {
        locale:
          parsed.settings && VALID_LOCALES.has(parsed.settings.locale)
            ? parsed.settings.locale
            : DEFAULT_SETTINGS.locale,
        onboardingCompleted:
          typeof parsed.settings?.onboardingCompleted === 'boolean'
            ? parsed.settings.onboardingCompleted
            : false,
        uiScale:
          parsed.settings && VALID_SCALES.has(parsed.settings.uiScale)
            ? parsed.settings.uiScale
            : DEFAULT_SETTINGS.uiScale,
        theme:
          parsed.settings && VALID_THEMES.has(parsed.settings.theme)
            ? parsed.settings.theme
            : DEFAULT_SETTINGS.theme,
        animationsEnabled:
          typeof parsed.settings?.animationsEnabled === 'boolean'
            ? parsed.settings.animationsEnabled
            : DEFAULT_SETTINGS.animationsEnabled,
        videoDecodeMode:
          parsed.settings && VALID_DECODE.has(parsed.settings.videoDecodeMode)
            ? parsed.settings.videoDecodeMode
            : DEFAULT_SETTINGS.videoDecodeMode,
      };
      return { version: 1, settings, profiles };
    } catch {
      return { version: 1, settings: { ...DEFAULT_SETTINGS }, profiles: [] };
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

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    if (patch.locale && VALID_LOCALES.has(patch.locale)) {
      this.data.settings.locale = patch.locale;
    }
    if (typeof patch.onboardingCompleted === 'boolean') {
      this.data.settings.onboardingCompleted = patch.onboardingCompleted;
    }
    if (patch.uiScale && VALID_SCALES.has(patch.uiScale)) {
      this.data.settings.uiScale = patch.uiScale;
    }
    if (patch.theme && VALID_THEMES.has(patch.theme)) {
      this.data.settings.theme = patch.theme;
    }
    if (typeof patch.animationsEnabled === 'boolean') {
      this.data.settings.animationsEnabled = patch.animationsEnabled;
    }
    if (patch.videoDecodeMode && VALID_DECODE.has(patch.videoDecodeMode)) {
      this.data.settings.videoDecodeMode = patch.videoDecodeMode;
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
    const locale: LocaleCode = VALID_LOCALES.has(input.locale)
      ? input.locale
      : this.data.settings.locale;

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
      shortcuts: cleanShortcuts,
      allowedDomains: deriveAllowedDomainsFromUrls(cleanShortcuts.map((s) => s.url)),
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
    this.save();
    return true;
  }

  updateProfileLocale(profileId: string, locale: LocaleCode): ProfileSummary | null {
    const profile = this.getRawProfile(profileId);
    if (!profile || !VALID_LOCALES.has(locale)) return null;
    profile.locale = locale;
    this.save();
    return toProfileSummary(profile);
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
      });
    }

    profile.shortcuts = cleanShortcuts;
    profile.allowedDomains = deriveAllowedDomainsFromUrls(cleanShortcuts.map((s) => s.url));
    this.save();
    return toProfileSummary(profile);
  }
}
