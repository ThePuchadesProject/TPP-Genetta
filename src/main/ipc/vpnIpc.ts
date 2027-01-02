import fs from 'fs';
import {
  app,
  dialog,
  ipcMain,
  type BrowserWindow,
  type IpcMainInvokeEvent,
  type Session,
} from 'electron';
import type { AppStatePayload } from '../../shared/types.js';
import {
  encryptVpnConf,
  parseWireGuardConf,
  type VpnManager,
} from '../vpn.js';

export type VpnIpcContext = {
  assertTrustedIpcSender: (event: IpcMainInvokeEvent) => void;
  getMainWindow: () => BrowserWindow | null;
  isIncognito: () => boolean;
  getActiveProfileId: () => string | null;
  getActiveProfilePin: () => string | null;
  getProfileSession: (profileId: string) => Session;
  getVpnManager: () => VpnManager | null;
  clearVpnTransientError: () => void;
  applyWebRtcPolicyToOpenTabs: (enabled: boolean) => void;
  setProfileVpnRecord: (
    profileId: string,
    record: ReturnType<typeof encryptVpnConf> | null,
  ) => void;
  hasProfileVpnRecord: (profileId: string) => boolean;
  setProfileVpnEnabled: (profileId: string, enabled: boolean) => void;
  startVpnForProfile: (
    profileId: string,
    pin: string | null,
  ) => Promise<{ ok: boolean; error?: string }>;
  buildAppState: () => AppStatePayload;
  emitAppState: () => void;
  emitWebState: () => void;
};

export function registerVpnIpc(ctx: VpnIpcContext): void {
  const { assertTrustedIpcSender } = ctx;

  ipcMain.handle('vpn:import', async (event) => {
    assertTrustedIpcSender(event);
    const activeProfileId = ctx.getActiveProfileId();
    if (ctx.isIncognito() || !activeProfileId) {
      return { ok: false, error: 'no-profile' };
    }
    const pickerOptions: Electron.OpenDialogOptions = {
      properties: ['openFile'],
      filters: [{ name: 'WireGuard', extensions: ['conf'] }],
    };
    const mainWindow = ctx.getMainWindow();
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, pickerOptions)
      : await dialog.showOpenDialog(pickerOptions);
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    const filePath = result.filePaths[0];
    let raw: string;
    try {
      const stat = fs.statSync(filePath);
      if (stat.size > 16 * 1024) {
        return { ok: false, error: 'invalid-size' };
      }
      raw = fs.readFileSync(filePath, 'utf-8');
    } catch {
      return { ok: false, error: 'read-failed' };
    }

    let parsed: ReturnType<typeof parseWireGuardConf>;
    try {
      parsed = parseWireGuardConf(raw);
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'invalid-config',
      };
    }

    await ctx.getVpnManager()?.stop(ctx.getProfileSession(activeProfileId));
    ctx.clearVpnTransientError();
    ctx.applyWebRtcPolicyToOpenTabs(false);
    const record = encryptVpnConf(
      parsed.sanitizedConf,
      parsed.endpoint,
      parsed.address,
      app.getPath('userData'),
      ctx.getActiveProfilePin(),
    );
    ctx.setProfileVpnRecord(activeProfileId, record);
    ctx.setProfileVpnEnabled(activeProfileId, false);
    ctx.emitAppState();
    ctx.emitWebState();
    return { ok: true, state: ctx.buildAppState() };
  });

  ipcMain.handle('vpn:set-enabled', async (event, enabled: unknown) => {
    assertTrustedIpcSender(event);
    const activeProfileId = ctx.getActiveProfileId();
    if (ctx.isIncognito() || !activeProfileId) {
      return { ok: false, error: 'no-profile' };
    }
    const want = Boolean(enabled);
    if (!want) {
      ctx.clearVpnTransientError();
      ctx.setProfileVpnEnabled(activeProfileId, false);
      await ctx.getVpnManager()?.stop(ctx.getProfileSession(activeProfileId));
      ctx.applyWebRtcPolicyToOpenTabs(false);
      ctx.emitAppState();
      ctx.emitWebState();
      return { ok: true, state: ctx.buildAppState() };
    }

    if (!ctx.hasProfileVpnRecord(activeProfileId)) {
      return { ok: false, error: 'not-configured', state: ctx.buildAppState() };
    }
    ctx.setProfileVpnEnabled(activeProfileId, true);
    const res = await ctx.startVpnForProfile(
      activeProfileId,
      ctx.getActiveProfilePin(),
    );
    return { ok: res.ok, error: res.error, state: ctx.buildAppState() };
  });

  ipcMain.handle('vpn:remove', async (event) => {
    assertTrustedIpcSender(event);
    const activeProfileId = ctx.getActiveProfileId();
    if (ctx.isIncognito() || !activeProfileId) {
      return { ok: false, error: 'no-profile' };
    }
    ctx.clearVpnTransientError();
    await ctx.getVpnManager()?.stop(ctx.getProfileSession(activeProfileId));
    ctx.applyWebRtcPolicyToOpenTabs(false);
    ctx.setProfileVpnRecord(activeProfileId, null);
    ctx.emitAppState();
    ctx.emitWebState();
    return { ok: true, state: ctx.buildAppState() };
  });
}
