import { ipcMain, shell, type IpcMainInvokeEvent, type WebContents } from 'electron';
import type {
  ImageFilterProfile,
  MediaControlAction,
  VideoDecodeMode,
} from '../../shared/types.js';
import type { LinuxGamepad } from '../gamepad.js';
import { controlMedia, readVideoStats } from '../media.js';
import { extractDomain } from '../security.js';
import { isSteamOS } from '../steam.js';

const VALID_MEDIA_ACTIONS = new Set<MediaControlAction>([
  'toggle-play',
  'pause',
  'seek-back',
  'seek-forward',
  'toggle-mute',
  'set-volume',
  'set-rate',
]);

export type MediaIpcContext = {
  assertTrustedIpcSender: (event: IpcMainInvokeEvent) => void;
  isIncognito: () => boolean;
  getActiveProfileId: () => string | null;
  getActiveDomain: () => string | null;
  getActiveFilter: () => ImageFilterProfile;
  getActiveWebContents: () => WebContents | null;
  getTargetWebContentsForFilterAll: () => WebContents[];
  getAllTabWebContents: () => WebContents[];
  setIncognitoFilter: (domain: string, filter: ImageFilterProfile) => void;
  setServiceFilter: (
    profileId: string,
    domain: string,
    patch: Partial<ImageFilterProfile>,
  ) => ImageFilterProfile;
  clampImageFilter: (raw: Partial<ImageFilterProfile>) => ImageFilterProfile;
  enqueueFilterUpdate: (wc: WebContents, filter: ImageFilterProfile) => void;
  getVideoDecodeMode: () => VideoDecodeMode;
  setSleepTimer: (minutes: number | null) => number | null;
  getGamepadInfo: () => ReturnType<LinuxGamepad['getDetectedInfo']> | null;
  setGamepadCapture: (enabled: boolean) => void;
  dismissGoogleNotice: () => void;
  updateWebViewBounds: () => void;
  emitWebState: () => void;
};

export function registerMediaIpc(ctx: MediaIpcContext): void {
  const { assertTrustedIpcSender } = ctx;

  ipcMain.handle('media:set-filter', (event, rawFilter: unknown) => {
    assertTrustedIpcSender(event);
    const domain = ctx.getActiveDomain();
    const wc = ctx.getActiveWebContents();
    if (!domain || !wc) {
      return ctx.getActiveFilter();
    }
    const patch = (
      rawFilter && typeof rawFilter === 'object' ? rawFilter : {}
    ) as Partial<ImageFilterProfile>;
    const applyToSameDomainTabs = (filterVal: ImageFilterProfile) => {
      for (const tabWc of ctx.getAllTabWebContents()) {
        if (extractDomain(tabWc.getURL()) === domain) {
          ctx.enqueueFilterUpdate(tabWc, filterVal);
        }
      }
    };
    if (ctx.isIncognito()) {
      const clamped = ctx.clampImageFilter(patch);
      ctx.setIncognitoFilter(domain, clamped);
      applyToSameDomainTabs(clamped);
      ctx.emitWebState();
      return clamped;
    }
    const activeProfileId = ctx.getActiveProfileId();
    if (!activeProfileId) return ctx.getActiveFilter();
    const saved = ctx.setServiceFilter(activeProfileId, domain, patch);
    applyToSameDomainTabs(saved);
    ctx.emitWebState();
    return saved;
  });

  ipcMain.handle('media:apply-filter-all', (event, rawFilter: unknown) => {
    assertTrustedIpcSender(event);
    const patch = (
      rawFilter && typeof rawFilter === 'object' ? rawFilter : {}
    ) as Partial<ImageFilterProfile>;
    const clamped = ctx.clampImageFilter(patch);
    const activeProfileId = ctx.getActiveProfileId();

    for (const tabWc of ctx.getTargetWebContentsForFilterAll()) {
      const dom = extractDomain(tabWc.getURL());
      if (dom) {
        if (ctx.isIncognito()) {
          ctx.setIncognitoFilter(dom, clamped);
        } else if (activeProfileId) {
          ctx.setServiceFilter(activeProfileId, dom, clamped);
        }
      }
      ctx.enqueueFilterUpdate(tabWc, clamped);
    }
    ctx.emitWebState();
    return clamped;
  });

  ipcMain.handle('media:control', async (event, action: unknown, value?: unknown) => {
    assertTrustedIpcSender(event);
    const wc = ctx.getActiveWebContents();
    if (!wc) return false;
    if (typeof action !== 'string' || !VALID_MEDIA_ACTIONS.has(action as MediaControlAction)) {
      return false;
    }
    return controlMedia(
      wc,
      action as MediaControlAction,
      typeof value === 'number' ? value : undefined,
    );
  });

  ipcMain.handle('media:get-stats', async (event) => {
    assertTrustedIpcSender(event);
    const wc = ctx.getActiveWebContents();
    const mode = ctx.getVideoDecodeMode();
    if (!wc) {
      return {
        hasVideo: false,
        hasMedia: false,
        paused: true,
        muted: false,
        volume: 1,
        playbackRate: 1,
        width: 0,
        height: 0,
        fps: null,
        suggestedHz: null,
        totalFrames: 0,
        droppedFrames: 0,
        decodeMode: mode,
        currentTime: 0,
        duration: 0,
      };
    }
    return readVideoStats(wc, mode);
  });

  ipcMain.handle('media:set-sleep-timer', (event, minutes: unknown) => {
    assertTrustedIpcSender(event);
    return ctx.setSleepTimer(typeof minutes === 'number' ? minutes : null);
  });

  ipcMain.handle('gamepad:get-info', (event) => {
    assertTrustedIpcSender(event);
    return (
      ctx.getGamepadInfo() ?? {
        connected: false,
        style: isSteamOS() ? 'steamdeck' : 'xbox',
        name: null,
      }
    );
  });

  ipcMain.handle('gamepad:set-capture', (event, enabled: unknown) => {
    assertTrustedIpcSender(event);
    ctx.setGamepadCapture(Boolean(enabled));
  });

  ipcMain.handle('web:dismiss-google-notice', (event) => {
    assertTrustedIpcSender(event);
    ctx.dismissGoogleNotice();
    ctx.updateWebViewBounds();
    ctx.emitWebState();
  });

  ipcMain.handle('web:open-active-external', async (event) => {
    assertTrustedIpcSender(event);
    const wc = ctx.getActiveWebContents();
    if (!wc) return false;
    const rawUrl = wc.getURL();
    let target = 'https://www.youtube.com/';
    try {
      const parsed = new URL(rawUrl);
      if (parsed.hostname.toLowerCase() === 'accounts.google.com') {
        const cont = parsed.searchParams.get('continue');
        if (cont) {
          const contUrl = new URL(cont);
          if (contUrl.protocol === 'https:') {
            target = contUrl.toString();
          }
        }
      } else if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        target = parsed.toString();
      }
    } catch {
      target = 'https://www.youtube.com/';
    }
    try {
      await shell.openExternal(target);
      return true;
    } catch {
      return false;
    }
  });
}
