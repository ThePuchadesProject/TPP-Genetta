import { app, clipboard, ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import type { WidevineStatusInfo } from '../../shared/types.js';
import { addToSteam, isSteamOS } from '../steam.js';
import type { GenettaUpdater } from '../updater.js';

const ALLOWED_EXTERNAL_LINKS: Record<
  'github' | 'linkedin' | 'website' | 'releases',
  string
> = {
  github: 'https://github.com/ThePuchadesProject',
  linkedin: 'https://www.linkedin.com/in/joselupuchades/',
  website: 'https://thepuchadesproject.com',
  releases: 'https://github.com/ThePuchadesProject/TPP-Genetta/releases',
};

export type SystemIpcContext = {
  assertTrustedIpcSender: (event: IpcMainInvokeEvent) => void;
  emitAppState: () => void;
  getWidevineStatus: () => WidevineStatusInfo;
  getVideoDecodeMode: () => string;
  getUpdater: () => GenettaUpdater | null;
  quitAppGracefully: () => Promise<void>;
  prepareForUpdateInstall: () => void;
};

export function registerSystemIpc(ctx: SystemIpcContext): void {
  const { assertTrustedIpcSender } = ctx;

  ipcMain.handle('system:add-to-steam', async (event) => {
    assertTrustedIpcSender(event);
    const res = await addToSteam(app.getAppPath());
    ctx.emitAppState();
    return res;
  });

  ipcMain.handle('system:open-issues', async (event) => {
    assertTrustedIpcSender(event);
    await shell.openExternal(
      'https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose',
    );
    return true;
  });

  ipcMain.handle('system:open-external', async (event, target: unknown) => {
    assertTrustedIpcSender(event);
    if (
      target !== 'github' &&
      target !== 'linkedin' &&
      target !== 'website' &&
      target !== 'releases'
    ) {
      return false;
    }
    await shell.openExternal(ALLOWED_EXTERNAL_LINKS[target]);
    return true;
  });

  ipcMain.handle('system:quit-app', async (event) => {
    assertTrustedIpcSender(event);
    await ctx.quitAppGracefully();
    return true;
  });

  ipcMain.handle('system:copy-diagnostics', (event) => {
    assertTrustedIpcSender(event);
    const widevineStatus = ctx.getWidevineStatus();
    const lines = [
      `TPP Genetta: v${app.getVersion()}`,
      `Engine: Electron ${process.versions.electron} / Chrome ${process.versions.chrome}`,
      `Widevine CDM: ${widevineStatus.version ?? widevineStatus.state}`,
      `Platform: ${process.platform} ${process.arch} (SteamOS: ${isSteamOS() ? 'yes' : 'no'})`,
      `Video decode mode: ${ctx.getVideoDecodeMode()}`,
      `Session type: ${process.env.XDG_SESSION_TYPE || 'unknown'}`,
    ];
    clipboard.writeText(lines.join('\n'));
    return true;
  });

  ipcMain.handle('updater:get-state', (event) => {
    assertTrustedIpcSender(event);
    return ctx.getUpdater()?.getState() ?? null;
  });

  ipcMain.handle('updater:check', async (event) => {
    assertTrustedIpcSender(event);
    const updater = ctx.getUpdater();
    if (!updater) return null;
    return updater.checkForUpdates(true);
  });

  ipcMain.handle('updater:install', async (event) => {
    assertTrustedIpcSender(event);
    const updater = ctx.getUpdater();
    if (!updater) return null;
    return updater.installUpdate(() => {
      ctx.prepareForUpdateInstall();
    });
  });
}
