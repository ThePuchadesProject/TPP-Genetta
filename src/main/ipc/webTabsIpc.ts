import { ipcMain, type BrowserWindow, type IpcMainInvokeEvent, type WebContents } from 'electron';
import { controlMedia } from '../media.js';
import { isHostAllowedForKids, validateServiceUrl } from '../security.js';

export type WebTabHandle = {
  id: string;
  shortcutId?: string;
  warning: 'http' | null;
  isPaused: () => boolean;
  setPendingResumePos: (pos: number) => void;
  markPlayedMedia: () => void;
  getWebContents: () => WebContents | null;
  loadUrl: (url: string) => void;
};

export type WebTabsIpcContext = {
  assertTrustedIpcSender: (event: IpcMainInvokeEvent) => void;
  getMainWindow: () => BrowserWindow | null;
  isIncognito: () => boolean;
  getActiveProfileId: () => string | null;
  getMaxTabs: () => number;
  getTabsCount: () => number;
  getTabOrder: () => string[];
  getTab: (tabId: string) => WebTabHandle | undefined;
  getActiveTabId: () => string | null;
  setActiveTabId: (tabId: string | null) => void;
  getRawProfile: (
    profileId: string,
  ) => {
    isKids: boolean;
    allowedDomains: string[];
    shortcuts: Array<{ id: string; url: string }>;
  } | null;
  createTabHandle: (
    profileId: string | null,
    url: string,
    isHttps: boolean,
    shortcutId?: string,
  ) => WebTabHandle;
  saveTabProgress: (tabId: string) => Promise<void>;
  destroyTab: (tabId: string) => void;
  normalizeUrlForMatch: (url: string) => string;
  buildResumeUrl: (url: string, resumePos?: number) => string;
  scheduleResumeSeek: (tabId: string) => void;
  scheduleSessionUrlsSnapshot: () => void;
  triggerOwnMprisPlayPause: () => Promise<boolean>;
  pollHomeMediaProgress: () => Promise<void>;
  returnToHome: () => void;
  emitBlockedKids: (url: string) => void;
  setWebVisible: (visible: boolean) => void;
  setWebBarVisible: (visible: boolean) => void;
  clearGoogleLoginBannerDismissed: () => void;
  setFullscreenMode: (fullscreen: boolean) => void;
  setPipMode: (enabled: boolean) => boolean;
  setKeyboardCaptureMode: (enabled: boolean) => void;
  setWebBarFocusState: (focused: boolean) => boolean;
  setMediaPanelOpenState: (open: boolean) => boolean;
  updateWebViewBounds: () => void;
  updatePowerSaveBlocker: () => void;
  emitWebState: () => void;
};

export function registerWebTabsIpc(ctx: WebTabsIpcContext): void {
  const { assertTrustedIpcSender } = ctx;

  ipcMain.handle(
    'web:open',
    (
      event,
      rawUrl: unknown,
      shortcutId?: unknown,
      resumeAtSec?: unknown,
      forceNewTab?: unknown,
    ) => {
      assertTrustedIpcSender(event);
      const activeProfileId = ctx.getActiveProfileId();
      if (!ctx.isIncognito() && !activeProfileId) {
        return { ok: false, error: 'no-profile' };
      }
      if (typeof rawUrl !== 'string') return { ok: false, error: 'invalid' };
      const checked = validateServiceUrl(rawUrl);
      if (!checked.ok || !checked.url) {
        return { ok: false, error: checked.error ?? 'invalid' };
      }

      const profile =
        !ctx.isIncognito() && activeProfileId
          ? ctx.getRawProfile(activeProfileId)
          : null;
      if (profile?.isKids && !isHostAllowedForKids(checked.url, profile.allowedDomains)) {
        ctx.emitBlockedKids(checked.url);
        return { ok: false, error: 'kids-blocked' };
      }

      const sId = typeof shortcutId === 'string' ? shortcutId : undefined;
      const resumePos =
        !ctx.isIncognito() &&
        typeof resumeAtSec === 'number' &&
        Number.isFinite(resumeAtSec) &&
        resumeAtSec >= 5
          ? resumeAtSec
          : undefined;
      const launchUrl = ctx.buildResumeUrl(checked.url, resumePos);
      const normTarget = ctx.normalizeUrlForMatch(checked.url);
      const wantForceNew = Boolean(forceNewTab);

      if ((resumePos !== undefined || ctx.getTabsCount() >= ctx.getMaxTabs()) && !wantForceNew) {
        for (const id of ctx.getTabOrder()) {
          const tab = ctx.getTab(id);
          const wc = tab?.getWebContents();
          if (!tab || !wc) continue;
          const matchesUrl = ctx.normalizeUrlForMatch(wc.getURL()) === normTarget;
          const matchesShortcut = Boolean(sId && tab.shortcutId === sId);
          if (resumePos !== undefined ? matchesUrl : matchesShortcut || matchesUrl) {
            ctx.setActiveTabId(tab.id);
            ctx.setWebVisible(true);
            ctx.setWebBarVisible(true);
            if (resumePos) {
              tab.setPendingResumePos(resumePos);
              ctx.scheduleResumeSeek(tab.id);
            }
            ctx.updateWebViewBounds();
            ctx.emitWebState();
            return { ok: true, isHttps: checked.isHttps };
          }
        }
      }

      if (ctx.getTabsCount() >= ctx.getMaxTabs()) {
        return { ok: false, error: 'max-tabs' };
      }

      const tab = ctx.createTabHandle(
        ctx.isIncognito() ? null : activeProfileId,
        launchUrl,
        Boolean(checked.isHttps),
        sId,
      );
      if (resumePos) {
        tab.setPendingResumePos(resumePos);
      }
      ctx.setActiveTabId(tab.id);
      ctx.setWebVisible(true);
      ctx.setWebBarVisible(true);
      ctx.updateWebViewBounds();
      tab.loadUrl(launchUrl);
      ctx.scheduleSessionUrlsSnapshot();
      ctx.emitWebState();
      return { ok: true, isHttps: checked.isHttps };
    },
  );

  ipcMain.handle('web:duplicate-site-tab', (event) => {
    assertTrustedIpcSender(event);
    const activeProfileId = ctx.getActiveProfileId();
    if (!ctx.isIncognito() && !activeProfileId) {
      return { ok: false, error: 'no-profile' };
    }
    if (ctx.getTabsCount() >= ctx.getMaxTabs()) {
      return { ok: false, error: 'max-tabs' };
    }
    const activeTabId = ctx.getActiveTabId();
    const currentTab = activeTabId ? ctx.getTab(activeTabId) : undefined;
    const currentWc = currentTab?.getWebContents();
    if (!currentTab || !currentWc) {
      return { ok: false, error: 'no-tab' };
    }

    const profile =
      !ctx.isIncognito() && activeProfileId
        ? ctx.getRawProfile(activeProfileId)
        : null;
    let targetUrl = '';
    if (currentTab.shortcutId && profile) {
      const sc = profile.shortcuts.find((s) => s.id === currentTab.shortcutId);
      if (sc?.url) targetUrl = sc.url;
    }
    if (!targetUrl) {
      const rawCurrent = currentWc.getURL();
      try {
        targetUrl = new URL(rawCurrent).origin;
      } catch {
        targetUrl = rawCurrent;
      }
    }

    const checked = validateServiceUrl(targetUrl);
    if (!checked.ok || !checked.url) {
      return { ok: false, error: 'invalid' };
    }
    if (profile?.isKids && !isHostAllowedForKids(checked.url, profile.allowedDomains)) {
      ctx.emitBlockedKids(checked.url);
      return { ok: false, error: 'kids-blocked' };
    }

    const newTab = ctx.createTabHandle(
      ctx.isIncognito() ? null : activeProfileId,
      checked.url,
      Boolean(checked.isHttps),
      currentTab.shortcutId,
    );
    ctx.setActiveTabId(newTab.id);
    ctx.setWebVisible(true);
    ctx.setWebBarVisible(true);
    ctx.updateWebViewBounds();
    newTab.loadUrl(checked.url);
    ctx.emitWebState();
    return { ok: true };
  });

  ipcMain.handle('web:switch-tab', (event, tabId: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof tabId !== 'string' || !ctx.getTab(tabId)) return { ok: false };
    ctx.setActiveTabId(tabId);
    ctx.clearGoogleLoginBannerDismissed();
    ctx.setWebVisible(true);
    ctx.setWebBarVisible(true);
    ctx.updateWebViewBounds();
    ctx.emitWebState();
    return { ok: true };
  });

  ipcMain.handle('web:close-tab', async (event, tabId: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof tabId !== 'string') return { ok: false };
    if (!ctx.getTab(tabId)) return { ok: false };
    await ctx.saveTabProgress(tabId);
    ctx.destroyTab(tabId);
    ctx.scheduleSessionUrlsSnapshot();
    ctx.updateWebViewBounds();
    ctx.emitWebState();
    return { ok: true };
  });

  ipcMain.handle('web:tab-media', async (event, tabId: unknown, action: unknown) => {
    assertTrustedIpcSender(event);
    if (typeof tabId !== 'string') return false;
    const tab = ctx.getTab(tabId);
    const wc = tab?.getWebContents();
    if (!tab || !wc) return false;
    if (action === 'toggle-mute') {
      tab.markPlayedMedia();
      wc.setAudioMuted(!wc.isAudioMuted());
      ctx.updatePowerSaveBlocker();
      ctx.emitWebState();
      return true;
    }
    if (action === 'toggle-play') {
      tab.markPlayedMedia();
      const isCurrentlyPlaying = !tab.isPaused();
      const desired: 'pause' | 'play' = isCurrentlyPlaying ? 'pause' : 'play';
      let ok = await controlMedia(wc, 'toggle-play', undefined, desired);
      if (!ok) {
        ok = await ctx.triggerOwnMprisPlayPause();
      }
      if (!ok && !wc.isDestroyed()) {
        wc.sendInputEvent({ type: 'keyDown', keyCode: 'MediaPlayPause' });
        wc.sendInputEvent({ type: 'keyUp', keyCode: 'MediaPlayPause' });
      }
      ctx.updatePowerSaveBlocker();
      ctx.emitWebState();
      const timer = setTimeout(() => {
        ctx.updatePowerSaveBlocker();
        void ctx.pollHomeMediaProgress();
        ctx.emitWebState();
      }, 250);
      timer.unref();
      return ok;
    }
    return false;
  });

  ipcMain.handle('web:close', (event) => {
    assertTrustedIpcSender(event);
    ctx.returnToHome();
    return { ok: true };
  });

  ipcMain.handle('web:nav', (event, action: unknown, url?: unknown) => {
    assertTrustedIpcSender(event);
    const activeTabId = ctx.getActiveTabId();
    const activeTab = activeTabId ? ctx.getTab(activeTabId) : undefined;
    const wc = activeTab?.getWebContents();
    if (!activeTab || !wc) return { ok: false };
    if (action === 'back' && wc.navigationHistory.canGoBack()) {
      wc.navigationHistory.goBack();
      return { ok: true };
    }
    if (action === 'forward' && wc.navigationHistory.canGoForward()) {
      wc.navigationHistory.goForward();
      return { ok: true };
    }
    if (action === 'reload') {
      wc.reload();
      return { ok: true };
    }
    const activeProfileId = ctx.getActiveProfileId();
    if (action === 'go' && typeof url === 'string' && (ctx.isIncognito() || activeProfileId)) {
      const checked = validateServiceUrl(url);
      if (!checked.ok || !checked.url) {
        return { ok: false, error: checked.error ?? 'invalid' };
      }
      const profile =
        !ctx.isIncognito() && activeProfileId
          ? ctx.getRawProfile(activeProfileId)
          : null;
      if (profile?.isKids && !isHostAllowedForKids(checked.url, profile.allowedDomains)) {
        ctx.emitBlockedKids(checked.url);
        return { ok: false, error: 'kids-blocked' };
      }
      activeTab.warning = checked.isHttps ? null : 'http';
      wc.loadURL(checked.url).catch(() => {});
      ctx.emitWebState();
      return { ok: true, isHttps: checked.isHttps };
    }
    return { ok: false };
  });

  ipcMain.handle('web:set-bar-visible', (event, visible: unknown) => {
    assertTrustedIpcSender(event);
    const next = Boolean(visible);
    ctx.setWebBarVisible(next);
    ctx.updateWebViewBounds();
    ctx.emitWebState();
    return next;
  });

  ipcMain.handle('window:toggle-fullscreen', (event) => {
    assertTrustedIpcSender(event);
    const mainWindow = ctx.getMainWindow();
    if (!mainWindow) return false;
    const next = !mainWindow.isFullScreen();
    ctx.setFullscreenMode(next);
    return next;
  });

  ipcMain.handle('window:set-pip', (event, enabled: unknown) => {
    assertTrustedIpcSender(event);
    return ctx.setPipMode(Boolean(enabled));
  });

  ipcMain.handle('keyboard:set-capture', (event, enabled: unknown) => {
    assertTrustedIpcSender(event);
    ctx.setKeyboardCaptureMode(Boolean(enabled));
  });

  ipcMain.handle('web:set-bar-focus', (event, focused: unknown) => {
    assertTrustedIpcSender(event);
    const next = ctx.setWebBarFocusState(Boolean(focused));
    ctx.emitWebState();
    return next;
  });

  ipcMain.handle('media:set-panel-open', (event, open: unknown) => {
    assertTrustedIpcSender(event);
    const next = ctx.setMediaPanelOpenState(Boolean(open));
    ctx.updateWebViewBounds();
    ctx.emitWebState();
    return next;
  });
}
