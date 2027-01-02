import fs from 'fs';
import path from 'path';
import {
  app,
  dialog,
  ipcMain,
  nativeImage,
  type BrowserWindow,
  type IpcMainInvokeEvent,
  type Session,
} from 'electron';
import type {
  AppSettings,
  AppStatePayload,
  CreateProfileInput,
  LocaleCode,
  ProfileAvatarIcon,
  ServiceShortcut,
  ThemeMode,
  UpdateProfileInput,
} from '../../shared/types.js';
import { deleteProfileChannelsState } from '../channels.js';
import { clearLocalMediaTokens } from '../localMedia.js';
import { deleteProfileM3uState } from '../m3u.js';
import type { GenettaStore } from '../store.js';
import { decryptVpnConf, encryptVpnConf, type VpnManager } from '../vpn.js';

export type ProfilesIpcContext = {
  assertTrustedIpcSender: (event: IpcMainInvokeEvent) => void;
  getMainWindow: () => BrowserWindow | null;
  store: GenettaStore;
  getVpnManager: () => VpnManager | null;
  getProfileSession: (profileId: string) => Session;
  isIncognito: () => boolean;
  enterIncognito: () => void;
  exitIncognito: () => Promise<void>;
  getActiveProfileId: () => string | null;
  setActiveProfileId: (profileId: string | null) => void;
  getActiveProfilePin: () => string | null;
  setActiveProfilePin: (pin: string | null) => void;
  applyAppTheme: (theme: ThemeMode) => void;
  applyGamepadSettings: (gamepadSettings: AppSettings['gamepad']) => void;
  snapshotActiveProfileSessionUrls: (profileId?: string | null) => void;
  destroyAllTabs: () => void;
  resetPlaybackAndShield: () => void;
  resetAllMediaForDeletedProfile: () => void;
  clearVpnTransientError: () => void;
  autoStartVpnIfEnabled: (profileId: string, pin: string | null) => Promise<void>;
  restoreProfileTabsInBackground: (profileId: string) => void;
  clearProfilePartition: (profileId: string, removeDir: boolean) => Promise<void>;
  clearProfileCacheOnly: (profileId: string) => Promise<void>;
  getDirSizeBytes: (dirPath: string) => number;
  buildHonestUserAgent: (defaultUA: string) => string;
  localeToAcceptLanguage: (locale: LocaleCode) => string;
  detectSafeImageMime: (buf: Buffer) => string | null;
  updatePowerSaveBlocker: () => void;
  buildAppState: () => AppStatePayload;
  emitAppState: () => void;
  emitWebState: () => void;
};

export function registerProfilesIpc(ctx: ProfilesIpcContext): void {
  const { assertTrustedIpcSender, store } = ctx;

  ipcMain.handle('app:get-state', (event) => {
    assertTrustedIpcSender(event);
    return ctx.buildAppState();
  });

  ipcMain.handle('app:set-incognito', async (event, enabled: unknown) => {
    assertTrustedIpcSender(event);
    if (Boolean(enabled)) {
      ctx.enterIncognito();
    } else {
      await ctx.exitIncognito();
    }
    return ctx.buildAppState();
  });

  ipcMain.handle('settings:update', (event, patch: unknown) => {
    assertTrustedIpcSender(event);
    const obj = (patch && typeof patch === 'object' ? patch : {}) as Partial<AppSettings>;
    const updated = store.updateSettings(obj);
    ctx.applyAppTheme(updated.theme);
    ctx.applyGamepadSettings(updated.gamepad);
    ctx.updatePowerSaveBlocker();
    if (obj.blockTrackers !== undefined || obj.maxTabs !== undefined) {
      ctx.emitWebState();
    }
    return updated;
  });

  ipcMain.handle('profile:create', async (event, input: unknown) => {
    assertTrustedIpcSender(event);
    if (ctx.isIncognito()) {
      await ctx.exitIncognito();
    }
    const payload = (input && typeof input === 'object' ? input : {}) as CreateProfileInput;
    const summary = store.createProfile(payload);
    const prevProfileId = ctx.getActiveProfileId();
    ctx.snapshotActiveProfileSessionUrls(prevProfileId);
    ctx.destroyAllTabs();
    ctx.resetPlaybackAndShield();
    ctx.clearVpnTransientError();
    await ctx.getVpnManager()?.stop(
      prevProfileId ? ctx.getProfileSession(prevProfileId) : undefined,
    );
    ctx.setActiveProfileId(summary.id);
    ctx.setActiveProfilePin(payload.pin?.trim() || null);
    ctx.emitWebState();
    return { profile: summary, state: ctx.buildAppState() };
  });

  ipcMain.handle('profile:verify-pin', (event, profileId: unknown, pin: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || typeof pin !== 'string') return false;
    return store.verifyProfilePin(profileId, pin);
  });

  ipcMain.handle('profile:select', async (event, profileId: unknown, pin: unknown) => {
    assertTrustedIpcSender(event);
    if (ctx.isIncognito()) {
      await ctx.exitIncognito();
    }
    if (profileId === null) {
      const prevProfileId = ctx.getActiveProfileId();
      ctx.snapshotActiveProfileSessionUrls(prevProfileId);
      ctx.destroyAllTabs();
      ctx.resetPlaybackAndShield();
      ctx.clearVpnTransientError();
      await ctx.getVpnManager()?.stop(
        prevProfileId ? ctx.getProfileSession(prevProfileId) : undefined,
      );
      ctx.setActiveProfileId(null);
      ctx.setActiveProfilePin(null);
      ctx.emitWebState();
      return { ok: true, state: ctx.buildAppState() };
    }
    if (typeof profileId !== 'string') return { ok: false, error: 'invalid' };
    const profile = store.getRawProfile(profileId);
    if (!profile) return { ok: false, error: 'not-found' };
    const candidate = typeof pin === 'string' ? pin.trim() : '';
    if (profile.pinHash && profile.pinSalt) {
      if (!store.verifyProfilePin(profileId, candidate)) {
        return { ok: false, error: 'wrong-pin' };
      }
    }
    if (ctx.getActiveProfileId() !== profileId) {
      const prevProfileId = ctx.getActiveProfileId();
      ctx.snapshotActiveProfileSessionUrls(prevProfileId);
      ctx.destroyAllTabs();
      ctx.resetPlaybackAndShield();
      ctx.clearVpnTransientError();
      await ctx.getVpnManager()?.stop(
        prevProfileId ? ctx.getProfileSession(prevProfileId) : undefined,
      );
      const nextPin = profile.pinHash && profile.pinSalt ? candidate : null;
      ctx.setActiveProfileId(profileId);
      ctx.setActiveProfilePin(nextPin);
      await ctx.autoStartVpnIfEnabled(profileId, nextPin);
      ctx.restoreProfileTabsInBackground(profileId);
      ctx.emitWebState();
    }
    return { ok: true, state: ctx.buildAppState() };
  });

  ipcMain.handle('profile:delete', async (event, profileId: unknown, pin?: unknown) => {
    assertTrustedIpcSender(event);
    if (ctx.isIncognito()) {
      await ctx.exitIncognito();
    }
    if (typeof profileId !== 'string') return { ok: false, error: 'invalid' };
    const profile = store.getRawProfile(profileId);
    if (!profile) return { ok: false, error: 'not-found' };

    const isUnlockedActive = ctx.getActiveProfileId() === profileId;
    if (!isUnlockedActive && profile.pinHash && profile.pinSalt) {
      const candidate = typeof pin === 'string' ? pin : '';
      if (!store.verifyProfilePin(profileId, candidate)) {
        return { ok: false, error: 'wrong-pin' };
      }
    }

    const removed = store.deleteProfile(profileId);
    if (removed) {
      deleteProfileM3uState(app.getPath('userData'), profileId);
      deleteProfileChannelsState(app.getPath('userData'), profileId);
      if (ctx.getActiveProfileId() === profileId) {
        ctx.destroyAllTabs();
        ctx.resetAllMediaForDeletedProfile();
        clearLocalMediaTokens();
        ctx.updatePowerSaveBlocker();
        ctx.clearVpnTransientError();
        await ctx.getVpnManager()?.stop(ctx.getProfileSession(profileId));
        ctx.setActiveProfileId(null);
        ctx.setActiveProfilePin(null);
        ctx.emitWebState();
      }
      await ctx.clearProfilePartition(profileId, true);
    }
    return { ok: removed, state: ctx.buildAppState() };
  });

  ipcMain.handle('profile:clear-cache', async (event, profileId: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || profileId !== ctx.getActiveProfileId()) {
      return { ok: false };
    }
    await ctx.clearProfileCacheOnly(profileId);
    return { ok: true };
  });

  ipcMain.handle('profile:clear-data', async (event, profileId: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || profileId !== ctx.getActiveProfileId()) {
      return { ok: false };
    }
    ctx.destroyAllTabs();
    await ctx.clearProfilePartition(profileId, false);
    store.clearContinueWatching(profileId);
    store.clearProfileLastSessionUrls(profileId);
    deleteProfileChannelsState(app.getPath('userData'), profileId);
    ctx.emitAppState();
    ctx.emitWebState();
    return { ok: true };
  });

  ipcMain.handle(
    'profile:remove-continue-watching',
    (event, profileId: unknown, url: unknown) => {
      assertTrustedIpcSender(event);
      if (
        typeof profileId !== 'string' ||
        profileId !== ctx.getActiveProfileId() ||
        typeof url !== 'string'
      ) {
        return null;
      }
      return store.removeContinueWatching(profileId, url);
    },
  );

  ipcMain.handle('profile:update-locale', (event, profileId: unknown, locale: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || typeof locale !== 'string') return null;
    if (profileId !== ctx.getActiveProfileId()) return null;
    const updated = store.updateProfileLocale(profileId, locale as LocaleCode);
    if (updated) {
      const partSession = ctx.getProfileSession(profileId);
      const ua = ctx.buildHonestUserAgent(partSession.getUserAgent());
      partSession.setUserAgent(ua, ctx.localeToAcceptLanguage(updated.locale));
    }
    return updated;
  });

  ipcMain.handle('profile:get-storage-info', (event, profileId: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || profileId !== ctx.getActiveProfileId()) {
      return {
        shortcutsCount: 0,
        filtersCount: 0,
        continueWatchingCount: 0,
        vpnConfigured: false,
        vpnPinProtected: false,
        partitionBytes: 0,
      };
    }
    const counts = store.getProfileStorageCounts(profileId);
    const partDir = /^[a-zA-Z0-9-]+$/.test(profileId)
      ? path.join(app.getPath('userData'), 'Partitions', `profile-${profileId}`)
      : '';
    return {
      ...counts,
      partitionBytes: partDir ? ctx.getDirSizeBytes(partDir) : 0,
    };
  });

  ipcMain.handle('settings:export-backup', async (event) => {
    assertTrustedIpcSender(event);
    const opts: Electron.SaveDialogOptions = {
      defaultPath: 'tpp-genetta-backup.json',
      filters: [{ name: 'JSON', extensions: ['json'] }],
    };
    const mainWindow = ctx.getMainWindow();
    const result = mainWindow
      ? await dialog.showSaveDialog(mainWindow, opts)
      : await dialog.showSaveDialog(opts);
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true };
    }
    try {
      const payload = store.exportSafeBackup();
      fs.writeFileSync(result.filePath, JSON.stringify(payload, null, 2) + '\n', {
        encoding: 'utf-8',
        mode: 0o600,
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'write-failed' };
    }
  });

  ipcMain.handle('settings:import-backup', async (event) => {
    assertTrustedIpcSender(event);
    const opts: Electron.OpenDialogOptions = {
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    };
    const mainWindow = ctx.getMainWindow();
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, opts)
      : await dialog.showOpenDialog(opts);
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    try {
      const stat = fs.statSync(result.filePaths[0]);
      if (stat.size > 5 * 1024 * 1024) {
        return { ok: false, error: 'too-large' };
      }
      const parsed = JSON.parse(fs.readFileSync(result.filePaths[0], 'utf-8')) as unknown;
      const { importedProfiles } = store.importSafeBackup(parsed);
      const settings = store.getSettings();
      ctx.applyAppTheme(settings.theme);
      ctx.applyGamepadSettings(settings.gamepad);
      ctx.emitAppState();
      return { ok: true, importedProfiles, state: ctx.buildAppState() };
    } catch {
      return { ok: false, error: 'invalid-backup' };
    }
  });

  ipcMain.handle('profile:update-appearance', (event, profileId: unknown, patch: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || profileId !== ctx.getActiveProfileId()) return null;
    const obj = (patch && typeof patch === 'object' ? patch : {}) as {
      avatarColor?: string;
      avatarIcon?: ProfileAvatarIcon;
    };
    const updated = store.updateProfileAppearance(profileId, obj);
    if (updated) ctx.emitAppState();
    return updated;
  });

  ipcMain.handle('profile:pick-avatar-image', async (event) => {
    assertTrustedIpcSender(event);
    const pickerOptions: Electron.OpenDialogOptions = {
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    };
    const mainWindow = ctx.getMainWindow();
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, pickerOptions)
      : await dialog.showOpenDialog(pickerOptions);
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    try {
      const filePath = result.filePaths[0];
      const stat = fs.statSync(filePath);
      if (stat.size === 0 || stat.size > 5 * 1024 * 1024) {
        return { ok: false, error: 'invalid-size' };
      }
      const buffer = fs.readFileSync(filePath);
      const mime = ctx.detectSafeImageMime(buffer);
      if (mime !== 'image/png' && mime !== 'image/jpeg' && mime !== 'image/webp') {
        return { ok: false, error: 'invalid-image' };
      }
      let img = nativeImage.createFromBuffer(buffer);
      if (img.isEmpty()) {
        return { ok: false, error: 'invalid-image' };
      }
      const sz = img.getSize();
      const side = Math.min(sz.width, sz.height);
      if (side <= 0) {
        return { ok: false, error: 'invalid-image' };
      }
      if (sz.width !== sz.height) {
        img = img.crop({
          x: Math.floor((sz.width - side) / 2),
          y: Math.floor((sz.height - side) / 2),
          width: side,
          height: side,
        });
      }
      let resized = side > 128 ? img.resize({ width: 128, height: 128 }) : img;
      let dataUrl = resized.toDataURL();
      if (dataUrl.length > 140_000) {
        resized = img.resize({ width: 96, height: 96 });
        dataUrl = resized.toDataURL();
      }
      if (dataUrl.length > 160_000 || !dataUrl.startsWith('data:image/png;base64,')) {
        return { ok: false, error: 'invalid-image' };
      }
      return { ok: true, dataUrl };
    } catch {
      return { ok: false, error: 'read-failed' };
    }
  });

  ipcMain.handle('profile:update', (event, profileId: unknown, rawInput: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string') {
      return { ok: false, error: 'invalid' };
    }
    const profile = store.getRawProfile(profileId);
    if (!profile) {
      return { ok: false, error: 'not-found' };
    }
    const input = (
      rawInput && typeof rawInput === 'object' ? rawInput : {}
    ) as UpdateProfileInput;

    const hasExistingPin = Boolean(profile.pinHash && profile.pinSalt);
    const isUnlockedActive = ctx.getActiveProfileId() === profileId;
    const touchingPin = input.newPin !== undefined;

    if (hasExistingPin && (!isUnlockedActive || touchingPin)) {
      const candidate = typeof input.currentPin === 'string' ? input.currentPin.trim() : '';
      if (!store.verifyProfilePin(profileId, candidate)) {
        return { ok: false, error: 'wrong-pin' };
      }
    }

    if (input.name !== undefined && !input.name.trim()) {
      return { ok: false, error: 'name-required' };
    }

    if (typeof input.newPin === 'string') {
      const cleanNew = input.newPin.trim();
      if (cleanNew.length < 4 || cleanNew.length > 12) {
        return { ok: false, error: 'pin-length' };
      }
    }

    if (touchingPin) {
      const { record } = store.getProfileVpnRecord(profileId);
      if (record) {
        const oldPin =
          typeof input.currentPin === 'string' && input.currentPin.trim()
            ? input.currentPin.trim()
            : ctx.getActiveProfilePin();
        const nextPin = typeof input.newPin === 'string' ? input.newPin.trim() : null;
        try {
          const plain = decryptVpnConf(record, app.getPath('userData'), oldPin);
          const reencrypted = encryptVpnConf(
            plain,
            record.endpoint,
            record.address,
            app.getPath('userData'),
            nextPin,
          );
          store.setProfileVpnRecord(profileId, reencrypted);
        } catch {
          return { ok: false, error: 'vpn-reencrypt-failed' };
        }
      }
    }

    const updated = store.updateProfile(profileId, input);
    if (!updated) {
      return { ok: false, error: 'not-found' };
    }

    if (profileId === ctx.getActiveProfileId()) {
      if (touchingPin) {
        ctx.setActiveProfilePin(
          typeof input.newPin === 'string' ? input.newPin.trim() : null,
        );
      }
      if (input.locale) {
        const partSession = ctx.getProfileSession(profileId);
        const ua = ctx.buildHonestUserAgent(partSession.getUserAgent());
        partSession.setUserAgent(ua, ctx.localeToAcceptLanguage(updated.locale));
      }
    }

    ctx.emitAppState();
    return { ok: true, profile: updated, state: ctx.buildAppState() };
  });

  ipcMain.handle('profile:reorder', (event, orderedIds: unknown) => {
    assertTrustedIpcSender(event);
    if (!Array.isArray(orderedIds)) {
      return { ok: false };
    }
    store.reorderProfiles(orderedIds.filter((x): x is string => typeof x === 'string'));
    ctx.emitAppState();
    return { ok: true, state: ctx.buildAppState() };
  });

  ipcMain.handle('profile:update-shortcuts', (event, profileId: unknown, shortcuts: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof profileId !== 'string' || !Array.isArray(shortcuts)) return null;
    if (profileId !== ctx.getActiveProfileId()) return null;
    return store.updateShortcuts(profileId, shortcuts as ServiceShortcut[]);
  });
}
