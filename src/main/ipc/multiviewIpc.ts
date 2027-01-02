import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron';
import type {
  AppSettings,
  MultiViewLayout,
  MultiViewOverlayCorner,
  MultiViewOverlaySize,
  MultiViewPreset,
  ProfileSummary,
} from '../../shared/types.js';
import { controlMedia } from '../media.js';
import { VALID_MULTIVIEW_LAYOUTS } from '../multiview.js';
import { extractDomain, validateServiceUrl } from '../security.js';

export type MultiViewTabHandle = {
  id: string;
  fallbackTitle: string;
  getWebContents: () => WebContents | null;
  markPlayedMedia: () => void;
  loadUrl: (url: string) => void;
};

export type MultiViewIpcContext = {
  assertTrustedIpcSender: (event: IpcMainInvokeEvent) => void;
  maxSlots: number;
  isIncognito: () => boolean;
  getActiveProfileId: () => string | null;
  isPipMode: () => boolean;
  getTabsCount: () => number;
  hasTab: (tabId: string) => boolean;
  getTab: (tabId: string) => MultiViewTabHandle | undefined;
  getAllTabs: () => MultiViewTabHandle[];
  getActiveTabId: () => string | null;
  setActiveTabId: (tabId: string) => void;
  getLayout: () => MultiViewLayout;
  setLayout: (layout: MultiViewLayout) => void;
  getSlotTabIds: () => string[];
  setSlotTabIds: (ids: string[]) => void;
  syncMultiViewSlots: () => void;
  setPanelOpenState: (open: boolean) => boolean;
  updateWebViewBounds: () => void;
  updatePowerSaveBlocker: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  getSettings: () => AppSettings;
  saveMultiViewPreset: (
    profileId: string,
    input: {
      name: string;
      layout: MultiViewLayout;
      urls: string[];
      titles: string[];
      backgroundColor: string;
      gap: number;
      overlayCorner: MultiViewOverlayCorner;
      overlaySize: MultiViewOverlaySize;
    },
  ) => ProfileSummary | null;
  deleteMultiViewPreset: (profileId: string, presetId: string) => ProfileSummary | null;
  getProfileForLaunch: (
    profileId: string,
  ) => { isKids: boolean; multiViewPresets?: MultiViewPreset[] } | null;
  saveActiveTabProgress: () => Promise<void>;
  destroyAllTabs: () => void;
  createTabAndGetHandle: (profileId: string, url: string) => MultiViewTabHandle;
  activateMultiViewWorkspace: (layout: MultiViewLayout, tabIds: string[]) => void;
  scheduleSessionUrlsSnapshot: () => void;
  emitAppState: () => void;
  emitWebState: () => void;
};

export function registerMultiViewIpc(ctx: MultiViewIpcContext): void {
  const { assertTrustedIpcSender } = ctx;

  ipcMain.handle('multiview:set-layout', (event, layout: unknown) => {
    assertTrustedIpcSender(event);
    if (
      typeof layout !== 'string' ||
      !VALID_MULTIVIEW_LAYOUTS.has(layout as MultiViewLayout)
    ) {
      return false;
    }
    if (ctx.isPipMode() && layout !== 'single') {
      return false;
    }
    if (layout === 'pip-overlay-2' && ctx.getTabsCount() < 3) {
      return false;
    }
    if (layout !== 'single' && ctx.getTabsCount() < 2) {
      return false;
    }
    ctx.setLayout(layout as MultiViewLayout);
    ctx.syncMultiViewSlots();
    ctx.updateWebViewBounds();
    ctx.emitWebState();
    return true;
  });

  ipcMain.handle('multiview:set-panel-open', (event, open: unknown) => {
    assertTrustedIpcSender(event);
    const nextOpen = ctx.setPanelOpenState(Boolean(open) && !ctx.isPipMode());
    ctx.updateWebViewBounds();
    ctx.emitWebState();
    return nextOpen;
  });

  ipcMain.handle(
    'multiview:assign-slot',
    (event, slotIndex: unknown, tabId: unknown) => {
      assertTrustedIpcSender(event);
      if (
        typeof slotIndex !== 'number' ||
        !Number.isInteger(slotIndex) ||
        slotIndex < 0 ||
        slotIndex >= ctx.maxSlots ||
        typeof tabId !== 'string' ||
        !ctx.hasTab(tabId)
      ) {
        return false;
      }
      ctx.syncMultiViewSlots();
      const slots = [...ctx.getSlotTabIds()];
      const prevTabInSlot = slots[slotIndex];
      const existingSlotOfTab = slots.indexOf(tabId);
      while (slots.length <= slotIndex) {
        slots.push('');
      }
      slots[slotIndex] = tabId;
      if (existingSlotOfTab !== -1 && existingSlotOfTab !== slotIndex) {
        slots[existingSlotOfTab] = prevTabInSlot ?? '';
      }
      ctx.setSlotTabIds(slots.filter((id) => ctx.hasTab(id)));
      ctx.setActiveTabId(tabId);
      ctx.updateWebViewBounds();
      ctx.emitWebState();
      return true;
    },
  );

  ipcMain.handle('multiview:swap-slots', (event, a: unknown, b: unknown) => {
    assertTrustedIpcSender(event);
    const slots = [...ctx.getSlotTabIds()];
    if (
      typeof a !== 'number' ||
      typeof b !== 'number' ||
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      a < 0 ||
      b < 0 ||
      a >= slots.length ||
      b >= slots.length ||
      a === b
    ) {
      return false;
    }
    const tmp = slots[a];
    slots[a] = slots[b];
    slots[b] = tmp;
    ctx.setSlotTabIds(slots);
    ctx.updateWebViewBounds();
    ctx.emitWebState();
    return true;
  });

  ipcMain.handle('multiview:solo-audio', (event, targetTabId?: unknown) => {
    assertTrustedIpcSender(event);
    const target =
      typeof targetTabId === 'string' && ctx.hasTab(targetTabId)
        ? targetTabId
        : ctx.getActiveTabId();
    if (!target || !ctx.hasTab(target)) return false;
    for (const tab of ctx.getAllTabs()) {
      const wc = tab.getWebContents();
      if (!wc) continue;
      tab.markPlayedMedia();
      wc.setAudioMuted(tab.id !== target);
    }
    ctx.setActiveTabId(target);
    ctx.updatePowerSaveBlocker();
    ctx.emitWebState();
    return true;
  });

  ipcMain.handle('multiview:unmute-all', (event) => {
    assertTrustedIpcSender(event);
    for (const tab of ctx.getAllTabs()) {
      const wc = tab.getWebContents();
      if (!wc) continue;
      wc.setAudioMuted(false);
    }
    ctx.updatePowerSaveBlocker();
    ctx.emitWebState();
    return true;
  });

  ipcMain.handle('multiview:pause-all', (event) => {
    assertTrustedIpcSender(event);
    for (const tab of ctx.getAllTabs()) {
      const wc = tab.getWebContents();
      if (!wc) continue;
      void controlMedia(wc, 'pause');
    }
    ctx.updatePowerSaveBlocker();
    ctx.emitWebState();
    return true;
  });

  ipcMain.handle('multiview:set-style', (event, patch: unknown) => {
    assertTrustedIpcSender(event);
    if (!patch || typeof patch !== 'object') return false;
    const obj = patch as {
      backgroundColor?: unknown;
      gap?: unknown;
      overlayCorner?: unknown;
      overlaySize?: unknown;
    };
    const nextPatch: Partial<AppSettings> = {};
    if (
      typeof obj.backgroundColor === 'string' &&
      /^#[0-9a-fA-F]{6}$/.test(obj.backgroundColor)
    ) {
      nextPatch.multiViewBgColor = obj.backgroundColor;
    }
    if (obj.gap === 0 || obj.gap === 6 || obj.gap === 12) {
      nextPatch.multiViewGap = obj.gap;
    }
    if (
      obj.overlayCorner === 'top-left' ||
      obj.overlayCorner === 'top-right' ||
      obj.overlayCorner === 'bottom-left' ||
      obj.overlayCorner === 'bottom-right'
    ) {
      nextPatch.multiViewOverlayCorner = obj.overlayCorner as MultiViewOverlayCorner;
    }
    if (
      obj.overlaySize === 'small' ||
      obj.overlaySize === 'medium' ||
      obj.overlaySize === 'large'
    ) {
      nextPatch.multiViewOverlaySize = obj.overlaySize as MultiViewOverlaySize;
    }
    ctx.updateSettings(nextPatch);
    ctx.updateWebViewBounds();
    ctx.emitAppState();
    ctx.emitWebState();
    return true;
  });

  ipcMain.handle('multiview:save-preset', (event, rawName: unknown) => {
    assertTrustedIpcSender(event);
    const activeProfileId = ctx.getActiveProfileId();
    if (ctx.isIncognito() || !activeProfileId) {
      return { ok: false, error: 'no-profile' };
    }
    if (ctx.getLayout() === 'single') {
      return { ok: false, error: 'single-layout' };
    }
    const name = typeof rawName === 'string' ? rawName.trim().slice(0, 40) : '';
    if (!name) return { ok: false, error: 'invalid-name' };

    ctx.syncMultiViewSlots();
    const urls: string[] = [];
    const titles: string[] = [];
    for (const id of ctx.getSlotTabIds()) {
      const tab = ctx.getTab(id);
      const wc = tab?.getWebContents();
      if (!tab || !wc) continue;
      const checked = validateServiceUrl(wc.getURL());
      if (!checked.ok || !checked.url) continue;
      urls.push(checked.url);
      titles.push(
        (
          wc.getTitle() ||
          tab.fallbackTitle ||
          extractDomain(checked.url) ||
          checked.url
        ).slice(0, 60),
      );
      if (urls.length >= ctx.maxSlots) break;
    }
    if (urls.length < 2) {
      return { ok: false, error: 'need-two-tabs' };
    }
    const settings = ctx.getSettings();
    const updated = ctx.saveMultiViewPreset(activeProfileId, {
      name,
      layout: ctx.getLayout(),
      urls,
      titles,
      backgroundColor: settings.multiViewBgColor,
      gap: settings.multiViewGap,
      overlayCorner: settings.multiViewOverlayCorner,
      overlaySize: settings.multiViewOverlaySize,
    });
    if (!updated) return { ok: false, error: 'save-failed' };
    ctx.emitAppState();
    return { ok: true, profile: updated };
  });

  ipcMain.handle('multiview:delete-preset', (event, presetId: unknown) => {
    assertTrustedIpcSender(event);
    const activeProfileId = ctx.getActiveProfileId();
    if (ctx.isIncognito() || !activeProfileId || typeof presetId !== 'string') {
      return { ok: false };
    }
    const updated = ctx.deleteMultiViewPreset(activeProfileId, presetId);
    if (!updated) return { ok: false };
    ctx.emitAppState();
    return { ok: true, profile: updated };
  });

  ipcMain.handle('multiview:launch-preset', async (event, presetId: unknown) => {
    assertTrustedIpcSender(event);
    const activeProfileId = ctx.getActiveProfileId();
    if (ctx.isIncognito() || !activeProfileId || typeof presetId !== 'string') {
      return { ok: false, error: 'no-profile' };
    }
    const profile = ctx.getProfileForLaunch(activeProfileId);
    if (!profile) return { ok: false, error: 'no-profile' };
    if (profile.isKids) return { ok: false, error: 'kids-blocked' };
    const preset = profile.multiViewPresets?.find((p) => p.id === presetId);
    if (!preset) return { ok: false, error: 'not-found' };

    const validUrls: string[] = [];
    for (const rawUrl of preset.urls) {
      const checked = validateServiceUrl(rawUrl);
      if (!checked.ok || !checked.url) continue;
      validUrls.push(checked.url);
      if (validUrls.length >= ctx.maxSlots) break;
    }
    if (validUrls.length < 2) return { ok: false, error: 'invalid' };

    await ctx.saveActiveTabProgress();
    ctx.destroyAllTabs();

    const stylePatch: Partial<AppSettings> = {};
    if (preset.backgroundColor) stylePatch.multiViewBgColor = preset.backgroundColor;
    if (preset.gap === 0 || preset.gap === 6 || preset.gap === 12) {
      stylePatch.multiViewGap = preset.gap;
    }
    if (preset.overlayCorner) stylePatch.multiViewOverlayCorner = preset.overlayCorner;
    if (preset.overlaySize) stylePatch.multiViewOverlaySize = preset.overlaySize;
    if (Object.keys(stylePatch).length > 0) {
      ctx.updateSettings(stylePatch);
    }

    const created: MultiViewTabHandle[] = validUrls.map((url) =>
      ctx.createTabAndGetHandle(activeProfileId, url),
    );

    let targetLayout: MultiViewLayout = VALID_MULTIVIEW_LAYOUTS.has(preset.layout)
      ? preset.layout
      : 'split-h';
    if (targetLayout === 'pip-overlay-2' && created.length < 3) {
      targetLayout = 'pip-overlay';
    } else if (created.length < 2) {
      targetLayout = 'single';
    }

    ctx.activateMultiViewWorkspace(
      targetLayout,
      created.map((t) => t.id),
    );
    ctx.updateWebViewBounds();
    for (let i = 0; i < created.length; i++) {
      created[i].loadUrl(validUrls[i]);
    }
    ctx.scheduleSessionUrlsSnapshot();
    ctx.emitAppState();
    ctx.emitWebState();
    return { ok: true };
  });
}
