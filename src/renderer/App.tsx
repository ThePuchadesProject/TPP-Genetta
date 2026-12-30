import { useEffect, useMemo, useRef, useState } from 'react';
import { SERVICE_CATALOG, isRtlLocale } from '../shared/catalog.js';
import {
  DEFAULT_IMAGE_FILTER,
  type AppSettings,
  type AppStatePayload,
  type ContinueWatchingItem,
  type CreateProfileInput,
  type LocaleCode,
  type ProfileAvatarIcon,
  type ProfileSummary,
  type ServiceShortcut,
  type TextSize,
  type ThemeMode,
  type UpdateProfileInput,
  type UpdateStatePayload,
  type WebStatePayload,
} from '../shared/types.js';
import { createTranslator } from './i18n';
import {
  activateFocused,
  focusFirstInScope,
  focusWebBarInitial,
  moveSpatialFocus,
  stepScopeLinear,
} from './input/spatialNav';
import { GamepadSelectPicker } from './components/GamepadSelectPicker';
import { WelcomeFlow } from './components/WelcomeFlow';
import { ProfileSelector } from './components/ProfileSelector';
import { OnboardingWizard } from './components/OnboardingWizard';
import { HomeScreen } from './components/HomeScreen';
import { HomeTour, type TourTarget } from './components/HomeTour';
import { LiveTvView } from './components/LiveTvView';
import { LocalPlayerView } from './components/LocalPlayerView';
import { WebBar } from './components/WebBar';
import { MediaPanel } from './components/MediaPanel';
import { MultiViewPanel } from './components/MultiViewPanel';
import { SettingsModal } from './components/SettingsModal';

const EMPTY_WEB_STATE: WebStatePayload = {
  visible: false,
  tabs: [],
  activeTabId: null,
  maxTabs: 8,
  barVisible: true,
  isFullscreen: false,
  isPip: false,
  isGamingMode: false,
  isIncognito: false,
  vpnStatus: 'unconfigured',
  warning: null,
  panelOpen: false,
  webBarFocused: false,
  sleepTimerEndsAt: null,
  activeDomain: null,
  activeFilter: { ...DEFAULT_IMAGE_FILTER },
  multiView: {
    layout: 'single',
    panelOpen: false,
    backgroundColor: '#000000',
    gap: 6,
    overlayCorner: 'bottom-right',
    overlaySize: 'medium',
    slots: [],
  },
  blockedRequestsCount: 0,
  shieldEnabled: false,
};

export function App() {
  const [appState, setAppState] = useState<AppStatePayload | null>(null);
  const [webState, setWebState] = useState<WebStatePayload>(EMPTY_WEB_STATE);
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [replayingIntro, setReplayingIntro] = useState(false);
  const [homeTourOpen, setHomeTourOpen] = useState(false);
  const [tourHighlight, setTourHighlight] = useState<TourTarget | null>(null);
  const [liveTvOpen, setLiveTvOpen] = useState(false);
  const [localPlayerOpen, setLocalPlayerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [focusRingIdle, setFocusRingIdle] = useState(false);
  const [updateState, setUpdateState] = useState<UpdateStatePayload | null>(null);
  const [dismissedUpdateVersion, setDismissedUpdateVersion] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const localeRef = useRef<LocaleCode>('en-GB');
  const settingsOpenRef = useRef(false);
  const webVisibleRef = useRef(false);
  const webStateRef = useRef<WebStatePayload>(EMPTY_WEB_STATE);
  const homeTourOpenRef = useRef(false);
  const liveTvOpenRef = useRef(false);
  const localPlayerOpenRef = useRef(false);
  const focusIdleTimerRef = useRef<number | null>(null);
  const prevOverlayActiveRef = useRef(false);
  const startupActionRanRef = useRef<string | null>(null);

  settingsOpenRef.current = settingsOpen;
  webVisibleRef.current = webState.visible;
  webStateRef.current = webState;
  homeTourOpenRef.current = homeTourOpen;
  liveTvOpenRef.current = liveTvOpen;
  localPlayerOpenRef.current = localPlayerOpen;

  const wakeFocusRing = () => {
    setFocusRingIdle(false);
    if (focusIdleTimerRef.current !== null) {
      window.clearTimeout(focusIdleTimerRef.current);
    }
    focusIdleTimerRef.current = window.setTimeout(() => {
      setFocusRingIdle(true);
      focusIdleTimerRef.current = null;
    }, 3000);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  useEffect(() => {
    let mounted = true;
    window.genetta.getState().then((state) => {
      if (!mounted) return;
      setAppState(state);
      if (state.settings.onboardingCompleted && state.profiles.length === 0) {
        setCreatingProfile(true);
      }
    });

    window.genetta.getUpdateState().then((uState) => {
      if (mounted && uState) setUpdateState(uState);
    });
    window.genetta.getGamepadInfo().then((info) => {
      if (mounted && info) setGamepadConnected(Boolean(info.connected));
    });
    const offGamepadInfo = window.genetta.onGamepadLogicalButton(({ info }) => {
      if (mounted && info) setGamepadConnected(Boolean(info.connected));
    });
    const offWebBarEnter = window.genetta.onGamepadWebBarEnter((dir) => {
      window.setTimeout(() => focusWebBarInitial(dir), 35);
    });

    const offApp = window.genetta.onAppStateChanged((next) => {
      setAppState(next);
    });
    const offUpdate = window.genetta.onUpdateStateChanged((next) => {
      setUpdateState(next);
    });
    const offWeb = window.genetta.onWebStateChanged((next) => {
      setWebState(next);
      if (next.visible) {
        setLiveTvOpen(false);
        setLocalPlayerOpen(false);
      }
    });
    const offToggleSettings = window.genetta.onToggleSettings(() => {
      if (
        !webVisibleRef.current &&
        !homeTourOpenRef.current &&
        !liveTvOpenRef.current &&
        !localPlayerOpenRef.current
      ) {
        setSettingsOpen((prev) => !prev);
      }
    });
    const offKids = window.genetta.onBlockedKids((payload) => {
      const tr = createTranslator(localeRef.current);
      showToast(tr('web.kidsBlocked', { domain: payload.domain }));
    });
    const offWebActivity = window.genetta.onWebActivity(() => {
      wakeFocusRing();
    });
    const offGamepad = window.genetta.onGamepadAction((action) => {
      setGamepadConnected(true);
      if (document.querySelector('.select-picker-backdrop')) {
        if (
          action === 'up' ||
          action === 'down' ||
          action === 'left' ||
          action === 'right'
        ) {
          moveSpatialFocus(action);
        } else if (action === 'confirm') {
          activateFocused();
        } else if (action === 'back') {
          window.dispatchEvent(new CustomEvent('genetta:close-select-picker'));
        }
        return;
      }

      const ws = webStateRef.current;
      const inWebUiOverlay =
        ws.visible && (ws.panelOpen || ws.multiView.panelOpen || ws.webBarFocused);

      if (ws.visible && !inWebUiOverlay) return;

      if (inWebUiOverlay) {
        wakeFocusRing();
        if (action === 'toggle-panel') {
          if (ws.panelOpen) {
            void window.genetta.setMediaPanelOpen(false);
          } else if (!ws.isPip) {
            void window.genetta.setMediaPanelOpen(true);
          }
          return;
        }
        if (ws.webBarFocused) {
          if (action === 'prev-tab' || action === 'left') {
            stepScopeLinear(-1);
          } else if (action === 'next-tab' || action === 'right') {
            stepScopeLinear(1);
          } else if (action === 'down' || action === 'back') {
            void window.genetta.setWebBarFocus(false);
          } else if (action === 'confirm') {
            activateFocused();
          } else if (action === 'menu') {
            void window.genetta.closeWeb();
          }
          return;
        }
        if (
          action === 'up' ||
          action === 'down' ||
          action === 'left' ||
          action === 'right'
        ) {
          moveSpatialFocus(action);
          return;
        }
        if (action === 'confirm') {
          activateFocused();
          return;
        }
        if (action === 'back') {
          if (ws.panelOpen) void window.genetta.setMediaPanelOpen(false);
          if (ws.multiView.panelOpen) void window.genetta.setMultiViewPanelOpen(false);
          return;
        }
        if (action === 'menu') {
          void window.genetta.closeWeb();
          return;
        }
        if (action === 'prev-tab' || action === 'next-tab') {
          const zones: Array<'panel' | 'multiview' | 'bar'> = ws.isPip
            ? ['bar']
            : ['panel', 'multiview', 'bar'];
          const current: 'panel' | 'multiview' | 'bar' = ws.panelOpen
            ? 'panel'
            : ws.multiView.panelOpen
              ? 'multiview'
              : 'bar';
          const delta = action === 'next-tab' ? 1 : -1;
          const idx = zones.indexOf(current);
          const next = zones[(idx + delta + zones.length) % zones.length];
          if (next === 'panel') {
            void window.genetta.setMediaPanelOpen(true);
            window.setTimeout(() => focusFirstInScope(), 50);
          } else if (next === 'multiview') {
            void window.genetta.setMultiViewPanelOpen(true);
            window.setTimeout(() => focusFirstInScope(), 50);
          } else {
            void window.genetta.setWebBarFocus(true);
            window.setTimeout(() => focusWebBarInitial(delta === 1 ? 'next' : 'prev'), 50);
          }
          return;
        }
        return;
      }

      if (
        (liveTvOpenRef.current || localPlayerOpenRef.current) &&
        !settingsOpenRef.current &&
        document.querySelectorAll('.modal-backdrop').length === 0
      ) {
        window.dispatchEvent(new CustomEvent('genetta:livetv-activity'));
      }

      if (
        action === 'up' ||
        action === 'down' ||
        action === 'left' ||
        action === 'right'
      ) {
        moveSpatialFocus(action);
        return;
      }
      if (action === 'confirm') {
        activateFocused();
        return;
      }
      if (action === 'back') {
        if (homeTourOpenRef.current) return;
        if (settingsOpenRef.current) {
          setSettingsOpen(false);
          return;
        }
        const backdrops = document.querySelectorAll('.modal-backdrop');
        if (backdrops.length > 0) {
          const top = backdrops[backdrops.length - 1];
          const buttons = Array.from(top.querySelectorAll<HTMLButtonElement>('button'));
          const cancelBtn = buttons.find((b) => !b.classList.contains('primary') && !b.classList.contains('danger'));
          cancelBtn?.click();
          return;
        }
        if (liveTvOpenRef.current || localPlayerOpenRef.current) {
          window.dispatchEvent(
            new CustomEvent('genetta:livetv-gamepad', { detail: 'back' }),
          );
          return;
        }
        window.dispatchEvent(
          new CustomEvent('genetta:home-gamepad', { detail: 'back' }),
        );
        return;
      }
      if (action === 'menu' || action === 'toggle-panel') {
        if (homeTourOpenRef.current) return;
        if (liveTvOpenRef.current || localPlayerOpenRef.current) {
          window.dispatchEvent(
            new CustomEvent('genetta:livetv-gamepad', { detail: action }),
          );
          return;
        }
        if (action === 'menu') {
          setSettingsOpen((prev) => !prev);
        }
        return;
      }
      if (action === 'prev-tab' || action === 'next-tab') {
        if (settingsOpenRef.current) {
          window.dispatchEvent(
            new CustomEvent('genetta:settings-gamepad', { detail: action }),
          );
          return;
        }
        if (
          (liveTvOpenRef.current || localPlayerOpenRef.current) &&
          document.querySelectorAll('.modal-backdrop').length === 0
        ) {
          window.dispatchEvent(
            new CustomEvent('genetta:livetv-gamepad', { detail: action }),
          );
          return;
        }
        if (
          !liveTvOpenRef.current &&
          !localPlayerOpenRef.current &&
          !homeTourOpenRef.current &&
          document.querySelectorAll('.modal-backdrop').length === 0
        ) {
          window.dispatchEvent(
            new CustomEvent('genetta:home-gamepad', { detail: action }),
          );
        }
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (webVisibleRef.current) return;
      const target = e.target as HTMLElement | null;
      const isTextField =
        target instanceof HTMLInputElement &&
        target.type !== 'checkbox' &&
        target.type !== 'radio';
      if (isTextField || target instanceof HTMLSelectElement) return;

      if (e.key === 'ArrowUp') {
        if (moveSpatialFocus('up')) e.preventDefault();
      } else if (e.key === 'ArrowDown') {
        if (moveSpatialFocus('down')) e.preventDefault();
      } else if (e.key === 'ArrowLeft') {
        if (moveSpatialFocus('left')) e.preventDefault();
      } else if (e.key === 'ArrowRight') {
        if (moveSpatialFocus('right')) e.preventDefault();
      } else if (e.key === 'Escape' && settingsOpenRef.current) {
        e.preventDefault();
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      mounted = false;
      offApp();
      offUpdate();
      offWeb();
      offToggleSettings();
      offKids();
      offWebActivity();
      offGamepad();
      offGamepadInfo();
      offWebBarEnter();
      if (focusIdleTimerRef.current !== null) {
        window.clearTimeout(focusIdleTimerRef.current);
        focusIdleTimerRef.current = null;
      }
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    const overlayActive =
      webState.visible &&
      (webState.panelOpen || webState.multiView.panelOpen || webState.webBarFocused);
    if (overlayActive && !prevOverlayActiveRef.current) {
      window.requestAnimationFrame(() => {
        focusFirstInScope();
      });
    }
    prevOverlayActiveRef.current = overlayActive;
  }, [
    webState.visible,
    webState.panelOpen,
    webState.multiView.panelOpen,
    webState.webBarFocused,
  ]);

  useEffect(() => {
    if (!webState.visible || webState.multiView.layout === 'single') {
      setFocusRingIdle(false);
      if (focusIdleTimerRef.current !== null) {
        window.clearTimeout(focusIdleTimerRef.current);
        focusIdleTimerRef.current = null;
      }
      return;
    }
    wakeFocusRing();
    const onActivity = () => wakeFocusRing();
    window.addEventListener('mousemove', onActivity);
    window.addEventListener('mousedown', onActivity);
    window.addEventListener('keydown', onActivity);
    window.addEventListener('wheel', onActivity);
    return () => {
      window.removeEventListener('mousemove', onActivity);
      window.removeEventListener('mousedown', onActivity);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('wheel', onActivity);
    };
  }, [
    webState.visible,
    webState.multiView.layout,
    webState.activeTabId,
    webState.panelOpen,
    webState.multiView.panelOpen,
    webState.webBarFocused,
  ]);

  const activeProfile = useMemo(() => {
    if (!appState || !appState.activeProfileId) return null;
    return appState.profiles.find((p) => p.id === appState.activeProfileId) ?? null;
  }, [appState]);

  const activeLocale: LocaleCode = activeProfile?.locale ?? appState?.settings.locale ?? 'en-GB';
  localeRef.current = activeLocale;
  const t = useMemo(() => createTranslator(activeLocale), [activeLocale]);

  useEffect(() => {
    if (!appState) return;
    document.documentElement.dataset.textSize = appState.settings.textSize;
    document.documentElement.dataset.theme = appState.settings.theme;
    document.documentElement.dataset.accent = appState.settings.accentPreset;
    document.documentElement.dataset.animations = appState.settings.animationsEnabled
      ? 'on'
      : 'off';
  }, [appState]);

  useEffect(() => {
    if (!appState || appState.isIncognito || !appState.activeProfileId) {
      startupActionRanRef.current = null;
      return;
    }
    if (startupActionRanRef.current === appState.activeProfileId) return;
    const prof = appState.profiles.find((p) => p.id === appState.activeProfileId);
    if (!prof) return;
    startupActionRanRef.current = prof.id;
    const action = prof.startupAction;
    if (!prof.isKids && action.type === 'livetv') {
      setLiveTvOpen(true);
    } else if (!prof.isKids && action.type === 'preset') {
      void window.genetta.launchMultiViewPreset(action.presetId);
    }
  }, [appState]);

  useEffect(() => {
    if (!appState) return;
    const applyScale = () => {
      const mode = appState.settings.uiScale;
      let effective: 'deck' | 'tv-1080' | 'tv-4k';
      if (mode === 'auto') {
        if (window.innerWidth >= 2200) effective = 'tv-4k';
        else if (window.innerWidth >= 1700) effective = 'tv-1080';
        else effective = 'deck';
      } else {
        effective = mode;
      }
      document.documentElement.dataset.uiScale = effective;
    };
    applyScale();
    if (appState.settings.uiScale === 'auto') {
      window.addEventListener('resize', applyScale);
      return () => window.removeEventListener('resize', applyScale);
    }
    return undefined;
  }, [appState?.settings.uiScale]);

  useEffect(() => {
    document.documentElement.lang = activeLocale;
    document.documentElement.dir = isRtlLocale(activeLocale) ? 'rtl' : 'ltr';
  }, [activeLocale]);

  const incognitoProfile = useMemo<ProfileSummary>(
    () => ({
      id: 'incognito',
      name: t('incognito.label'),
      isKids: false,
      hasPin: false,
      avatarColor: '#3F4552',
      avatarIcon: 'initials',
      locale: activeLocale,
      allowedDomains: [],
      extraAllowedDomains: [],
      startupAction: { type: 'home' },
      continueWatching: [],
      multiViewPresets: [],
      shortcuts: SERVICE_CATALOG.filter(
        (e) => e.regions.includes('global') && !e.needsUserUrl,
      ).map((e) => ({
        id: e.id,
        name: e.name,
        url: e.url,
        category: e.category,
        accentColor: e.accentColor,
      })),
    }),
    [activeLocale, t],
  );

  const handleToggleIncognito = async (next: boolean) => {
    setLiveTvOpen(false);
    setLocalPlayerOpen(false);
    const updated = await window.genetta.setIncognito(next);
    setAppState(updated);
  };

  const handleOpenRawUrl = async (rawUrl: string) => {
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const res = await window.genetta.openWeb(candidate);
    if (!res.ok) {
      if (res.error === 'kids-blocked') return;
      if (res.error === 'max-tabs') {
        showToast(t('tabs.maxReached', { max: webState.maxTabs }));
        return;
      }
      showToast(
        res.error === 'protocol' ? t('common.errorProtocol') : t('common.errorInvalidUrl'),
      );
      return;
    }
    if (res.isHttps === false) {
      showToast(t('common.warningHttp'));
    }
  };

  if (!appState) {
    return <div className="centered-screen">...</div>;
  }

  const handleCompleteWelcome = async (
    chosenLocale: LocaleCode,
    chosenTextSize: TextSize,
  ) => {
    const updated = await window.genetta.updateSettings({
      locale: chosenLocale,
      textSize: chosenTextSize,
      onboardingCompleted: true,
    });
    setAppState((prev) => (prev ? { ...prev, settings: updated } : prev));
    if (replayingIntro) {
      setReplayingIntro(false);
      if (activeProfile || appState.isIncognito) {
        setHomeTourOpen(true);
      }
      return;
    }
    if (appState.profiles.length === 0) {
      setCreatingProfile(true);
    }
  };

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    const updated = await window.genetta.updateSettings(patch);
    setAppState((prev) => (prev ? { ...prev, settings: updated } : prev));
  };

  const handleToggleTheme = () => {
    const order: ThemeMode[] = ['dark', 'oled', 'light'];
    const next = order[(order.indexOf(appState.settings.theme) + 1) % order.length];
    void handleUpdateSettings({ theme: next });
  };

  const handleToggleHomeLayout = () => {
    void handleUpdateSettings({
      homeLayout: appState.settings.homeLayout === 'grid' ? 'list' : 'grid',
    });
  };

  const handleUpdateProfile = async (
    profileId: string,
    input: UpdateProfileInput,
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await window.genetta.updateProfile(profileId, input);
    if (res.ok && res.state) {
      setAppState(res.state);
      showToast(t('profile.updated'));
    }
    return { ok: res.ok, error: res.error };
  };

  const handleReorderProfiles = async (orderedIds: string[]) => {
    const res = await window.genetta.reorderProfiles(orderedIds);
    if (res.ok && res.state) {
      setAppState(res.state);
      showToast(t('profile.orderSaved'));
    }
  };

  const handleUpdateProfileLocale = async (profileId: string, locale: LocaleCode) => {
    const updated = await window.genetta.updateProfileLocale(profileId, locale);
    if (!updated) return;
    setAppState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
      };
    });
  };

  const handleUpdateProfileAppearance = async (
    profileId: string,
    patch: { avatarColor?: string; avatarIcon?: ProfileAvatarIcon },
  ) => {
    const updated = await window.genetta.updateProfileAppearance(profileId, patch);
    if (!updated) return;
    setAppState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
      };
    });
  };

  const handleSaveMultiViewPreset = async (name: string): Promise<boolean> => {
    const res = await window.genetta.saveMultiViewPreset(name);
    if (res.ok) {
      if (res.profile) {
        const updated = res.profile;
        setAppState((prev) =>
          prev
            ? {
                ...prev,
                profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
              }
            : prev,
        );
      }
      showToast(t('multiview.sceneSaved'));
      return true;
    }
    return false;
  };

  const handleDeleteMultiViewPreset = async (presetId: string) => {
    const res = await window.genetta.deleteMultiViewPreset(presetId);
    if (res.ok) {
      if (res.profile) {
        const updated = res.profile;
        setAppState((prev) =>
          prev
            ? {
                ...prev,
                profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
              }
            : prev,
        );
      }
      showToast(t('multiview.sceneDeleted'));
    }
  };

  const handleLaunchMultiViewPreset = async (presetId: string) => {
    const res = await window.genetta.launchMultiViewPreset(presetId);
    if (!res.ok) {
      showToast(t('common.errorInvalidUrl'));
    }
  };

  const handleCreateProfile = async (input: CreateProfileInput) => {
    const res = await window.genetta.createProfile(input);
    setAppState(res.state);
    setCreatingProfile(false);
    if (!res.state.settings.homeTourCompleted) {
      setHomeTourOpen(true);
    }
  };

  const handleFinishHomeTour = async () => {
    setHomeTourOpen(false);
    setTourHighlight(null);
    await handleUpdateSettings({ homeTourCompleted: true });
  };

  const handleSelectProfile = async (profileId: string, pin?: string) => {
    setLiveTvOpen(false);
    setLocalPlayerOpen(false);
    const res = await window.genetta.selectProfile(profileId, pin);
    if (res.ok && res.state) {
      setAppState(res.state);
    }
    return res;
  };

  const handleSwitchProfile = async () => {
    setLiveTvOpen(false);
    setLocalPlayerOpen(false);
    if (appState.profiles.length <= 1) {
      setCreatingProfile(true);
      return;
    }
    const res = await window.genetta.selectProfile(null);
    if (res.ok && res.state) {
      setAppState(res.state);
    }
  };

  const handleDeleteProfile = async (profileId: string, pin?: string) => {
    const res = await window.genetta.deleteProfile(profileId, pin);
    if (res.ok && res.state) {
      setAppState(res.state);
      if (res.state.profiles.length === 0) {
        setCreatingProfile(true);
      }
    }
    return res;
  };

  const handleClearProfileCache = async (profileId: string) => {
    const res = await window.genetta.clearProfileCache(profileId);
    if (res.ok) {
      showToast(t('settings.cacheCleared'));
    }
  };

  const handleClearProfileData = async (profileId: string) => {
    const res = await window.genetta.clearProfileData(profileId);
    if (res.ok) {
      showToast(t('settings.dataCleared'));
    }
  };

  const handleImportVpn = async () => {
    const res = await window.genetta.importVpnConfig();
    if (res.canceled) return;
    if (res.state) {
      setAppState(res.state);
    }
    if (res.ok) {
      showToast(t('vpn.imported'));
      return;
    }
    showToast(
      res.error === 'invalid-size' ? t('vpn.errorSize') : t('vpn.errorInvalid'),
    );
  };

  const handleSetVpnEnabled = async (enabled: boolean) => {
    const res = await window.genetta.setVpnEnabled(enabled);
    if (res.state) {
      setAppState(res.state);
    }
    if (!res.ok) {
      showToast(t('vpn.errorStart'));
    }
  };

  const handleRemoveVpn = async () => {
    const res = await window.genetta.removeVpnConfig();
    if (res.state) {
      setAppState(res.state);
    }
    if (res.ok) {
      showToast(t('vpn.removed'));
    }
  };

  const handleExportBackup = async () => {
    const res = await window.genetta.exportBackup();
    if (res.canceled) return;
    showToast(res.ok ? t('backup.exported') : t('backup.error'));
  };

  const handleImportBackup = async () => {
    const res = await window.genetta.importBackup();
    if (res.canceled) return;
    if (res.state) {
      setAppState(res.state);
    }
    if (res.ok) {
      if (res.state && res.state.profiles.length > 0) {
        setCreatingProfile(false);
        if (
          res.state.profiles.length === 1 &&
          !res.state.profiles[0].hasPin &&
          !res.state.activeProfileId
        ) {
          const sel = await window.genetta.selectProfile(res.state.profiles[0].id);
          if (sel.ok && sel.state) {
            setAppState(sel.state);
          }
        }
      }
      showToast(t('backup.imported', { count: res.importedProfiles ?? 0 }));
      return;
    }
    showToast(t('backup.error'));
  };

  const handleAddToSteam = async () => {
    const res = await window.genetta.addToSteam();
    if (res.alreadyAdded) {
      showToast(t('settings.addedToSteam'));
      return;
    }
    if (res.ok) {
      showToast(t('settings.addToSteamSuccess'));
      return;
    }
    if (res.error === 'appimage-required') {
      showToast(t('settings.addToSteamNeedAppImage'));
      return;
    }
    showToast(t('settings.addToSteamError'));
  };

  const handleUpdateShortcuts = async (shortcuts: ServiceShortcut[]) => {
    if (!activeProfile) return;
    const updated = await window.genetta.updateShortcuts(activeProfile.id, shortcuts);
    if (!updated) return;
    setAppState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
      };
    });
  };

  const handleOpenService = async (shortcut: ServiceShortcut) => {
    const res = await window.genetta.openWeb(shortcut.url, shortcut.id);
    if (!res.ok) {
      if (res.error === 'kids-blocked') return;
      if (res.error === 'max-tabs') {
        showToast(t('tabs.maxReached', { max: webState.maxTabs }));
        return;
      }
      showToast(
        res.error === 'protocol' ? t('common.errorProtocol') : t('common.errorInvalidUrl'),
      );
      return;
    }
    if (res.isHttps === false) {
      showToast(t('common.warningHttp'));
    }
  };

  const handleResumeWatching = async (item: ContinueWatchingItem) => {
    const res = await window.genetta.openWeb(item.url, undefined, item.positionSec);
    if (!res.ok) {
      if (res.error === 'kids-blocked') return;
      if (res.error === 'max-tabs') {
        showToast(t('tabs.maxReached', { max: webState.maxTabs }));
        return;
      }
      showToast(
        res.error === 'protocol' ? t('common.errorProtocol') : t('common.errorInvalidUrl'),
      );
      return;
    }
    if (res.isHttps === false) {
      showToast(t('common.warningHttp'));
    }
  };

  const handleRemoveContinueWatching = async (url: string) => {
    if (!activeProfile) return;
    const updated = await window.genetta.removeContinueWatching(activeProfile.id, url);
    if (!updated) return;
    setAppState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
      };
    });
  };

  const handleToggleFullscreen = async () => {
    const entered = await window.genetta.toggleFullscreen();
    if (entered) {
      showToast(t('web.fullscreenHint'));
    }
  };

  const handleCheckUpdates = async () => {
    const res = await window.genetta.checkForUpdates();
    if (res) setUpdateState(res);
  };

  const handleInstallUpdate = async () => {
    const res = await window.genetta.installUpdate();
    if (res) setUpdateState(res);
  };

  const showUpdateBanner =
    !webState.visible &&
    updateState &&
    (updateState.status === 'available' ||
      updateState.status === 'downloading' ||
      updateState.status === 'verifying' ||
      updateState.status === 'installing') &&
    (updateState.status !== 'available' ||
      updateState.latestVersion !== dismissedUpdateVersion);

  if (webState.visible) {
    const handleNewSiteTab = () => {
      void window.genetta.duplicateSiteTab().then((res) => {
        if (!res.ok && res.error === 'max-tabs') {
          showToast(t('tabs.maxReached', { max: webState.maxTabs }));
        }
      });
    };
    return (
      <>
        {!webState.isPip && webState.multiView.layout !== 'single' && (
          <div
            className={`multiview-backdrop ${webState.barVisible && !webState.isFullscreen ? 'below-bar' : ''}`}
            style={{ backgroundColor: webState.multiView.backgroundColor }}
          >
            {webState.multiView.slots.map((slot) => {
              if (!slot.tabId) {
                return (
                  <div
                    key={slot.slotIndex}
                    className="multiview-empty-slot"
                    style={{
                      left: slot.x,
                      top: slot.y,
                      width: slot.width,
                      height: slot.height,
                    }}
                  >
                    <button type="button" onClick={handleNewSiteTab}>
                      + {t('tabs.newTab')}
                    </button>
                  </div>
                );
              }
              if (slot.isOverlay) return null;
              const isActive = slot.tabId === webState.activeTabId;
              const isIdle =
                focusRingIdle &&
                !webState.panelOpen &&
                !webState.multiView.panelOpen &&
                !webState.webBarFocused;
              return (
                <div
                  key={slot.slotIndex}
                  className={`multiview-slot-frame ${isActive ? 'active' : ''} ${isActive && isIdle ? 'idle' : ''}`}
                  style={{
                    left: Math.max(0, slot.x - 2),
                    top: Math.max(0, slot.y - 2),
                    width: slot.width + 4,
                    height: slot.height + 4,
                  }}
                />
              );
            })}
          </div>
        )}
        <WebBar
          webState={webState}
          t={t}
          onHome={() => {
            void window.genetta.closeWeb();
          }}
          onNav={(action) => {
            void window.genetta.navWeb(action);
          }}
          onSwitchTab={(tabId) => {
            void window.genetta.switchTab(tabId);
          }}
          onCloseTab={(tabId) => {
            void window.genetta.closeTab(tabId);
          }}
          onNewTab={handleNewSiteTab}
          onToggleMultiView={() => {
            void window.genetta.setMultiViewPanelOpen(!webState.multiView.panelOpen);
          }}
          onSoloAudio={() => {
            void window.genetta.soloMultiViewAudio();
          }}
          onUnmuteAll={() => {
            void window.genetta.unmuteAllTabs();
          }}
          onTogglePanel={() => {
            void window.genetta.setMediaPanelOpen(!webState.panelOpen);
          }}
          onSetPip={(next) => {
            void window.genetta.setPipMode(next);
          }}
          onPlayPause={() => {
            void window.genetta.controlMedia('toggle-play');
          }}
          onToggleFullscreen={() => {
            void handleToggleFullscreen();
          }}
        />
        {webState.multiView.panelOpen && !webState.isPip && (
          <MultiViewPanel
            webState={webState}
            gamepadConnected={gamepadConnected}
            t={t}
            onSetLayout={(layout) => {
              void window.genetta.setMultiViewLayout(layout);
            }}
            onAssignSlot={(slotIndex, tabId) => {
              void window.genetta.assignMultiViewSlot(slotIndex, tabId);
            }}
            onSwapSlots={(a, b) => {
              void window.genetta.swapMultiViewSlots(a, b);
            }}
            onSoloAudio={(targetTabId) => {
              void window.genetta.soloMultiViewAudio(targetTabId);
            }}
            onUnmuteAll={() => {
              void window.genetta.unmuteAllTabs();
            }}
            onToggleMute={(tabId) => {
              void window.genetta.controlTabMedia(tabId, 'toggle-mute');
            }}
            onNewTab={handleNewSiteTab}
            onStyleChange={(patch) => {
              void window.genetta.setMultiViewStyle(patch);
            }}
            onSavePreset={handleSaveMultiViewPreset}
            onClose={() => {
              void window.genetta.setMultiViewPanelOpen(false);
            }}
          />
        )}
        {webState.panelOpen && !webState.isPip && (
          <MediaPanel
            webState={webState}
            gamepadConnected={gamepadConnected}
            t={t}
            onControl={async (action, value) => {
              await window.genetta.controlMedia(action, value);
            }}
            onFilterChange={(filter) => {
              void window.genetta.setMediaFilter(filter);
            }}
            onApplyFilterAll={(filter) => {
              void window.genetta.applyFilterToAllVisible(filter);
            }}
            onSwitchTab={(tabId) => {
              void window.genetta.switchTab(tabId);
            }}
            onToggleTabMute={(tabId) => {
              void window.genetta.controlTabMedia(tabId, 'toggle-mute');
            }}
            onPauseAll={() => {
              void window.genetta.pauseAllTabs();
            }}
            onSoloAudio={() => {
              void window.genetta.soloMultiViewAudio();
            }}
            onUnmuteAll={() => {
              void window.genetta.unmuteAllTabs();
            }}
            onSetSleepTimer={(mins) => {
              void window.genetta.setSleepTimer(mins);
            }}
            onClose={() => {
              void window.genetta.setMediaPanelOpen(false);
            }}
          />
        )}
        <GamepadSelectPicker t={t} />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  const updateBannerNode =
    showUpdateBanner && updateState ? (
      <div
        className={`update-banner ${updateState.isSecurityUpdate ? 'security' : ''}`}
        role="status"
      >
        <div className="update-banner-text">
          <strong>
            {updateState.isSecurityUpdate
              ? t('updates.securityAvailable', { version: updateState.latestVersion ?? '' })
              : t('updates.available', { version: updateState.latestVersion ?? '' })}
          </strong>
          {updateState.status === 'downloading' && (
            <span className="field-hint">
              {t('updates.downloading', { percent: updateState.progressPercent ?? 0 })}
            </span>
          )}
          {updateState.status === 'verifying' && (
            <span className="field-hint">{t('updates.verifying')}</span>
          )}
          {updateState.status === 'installing' && (
            <span className="field-hint">{t('updates.installing')}</span>
          )}
        </div>
        <div className="row-inline">
          {updateState.status === 'available' && (
            <>
              <button
                type="button"
                onClick={() =>
                  setDismissedUpdateVersion(updateState.latestVersion ?? null)
                }
              >
                {t('updates.later')}
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  if (updateState.canAutoInstall) {
                    void handleInstallUpdate();
                  } else {
                    void window.genetta.openExternalLink('releases');
                  }
                }}
              >
                {updateState.canAutoInstall ? t('updates.updateNow') : t('about.viewReleases')}
              </button>
            </>
          )}
        </div>
      </div>
    ) : null;

  if (!appState.settings.onboardingCompleted || replayingIntro) {
    return (
      <>
        <WelcomeFlow
          initialLocale={appState.settings.locale}
          initialTextSize={appState.settings.textSize}
          theme={appState.settings.theme}
          isReplay={replayingIntro}
          onToggleTheme={handleToggleTheme}
          onComplete={handleCompleteWelcome}
        />
        {updateBannerNode}
        <GamepadSelectPicker t={t} />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  return (
    <>
      {creatingProfile ? (
        <OnboardingWizard
          initialLocale={appState.settings.locale}
          theme={appState.settings.theme}
          onToggleTheme={handleToggleTheme}
          canCancel={appState.profiles.length > 0}
          onCancel={() => setCreatingProfile(false)}
          onImportBackup={handleImportBackup}
          onComplete={handleCreateProfile}
        />
      ) : localPlayerOpen && (appState.isIncognito || (activeProfile && !activeProfile.isKids)) ? (
        <LocalPlayerView
          t={t}
          profileLocale={activeProfile?.locale ?? appState.settings.locale}
          hasOpenSubtitlesApiKey={Boolean(appState.settings.openSubtitlesApiKey)}
          gamepadConnected={gamepadConnected}
          isGamingMode={appState.isGamingMode}
          isFullscreen={webState.isFullscreen}
          isPip={webState.isPip}
          sleepTimerEndsAt={webState.sleepTimerEndsAt}
          onSetPip={(next) => {
            void window.genetta.setPipMode(next);
          }}
          onClose={() => {
            if (webState.isPip) {
              void window.genetta.setPipMode(false);
            }
            if (webState.isFullscreen) {
              void handleToggleFullscreen();
            }
            setLocalPlayerOpen(false);
          }}
          onToggleFullscreen={() => {
            void handleToggleFullscreen();
          }}
        />
      ) : liveTvOpen && (appState.isIncognito || (activeProfile && !activeProfile.isKids)) ? (
        <LiveTvView
          t={t}
          gamepadConnected={gamepadConnected}
          isGamingMode={appState.isGamingMode}
          isFullscreen={webState.isFullscreen}
          isPip={webState.isPip}
          isIncognito={appState.isIncognito}
          vpnStatus={appState.vpn.status}
          sleepTimerEndsAt={webState.sleepTimerEndsAt}
          onSetPip={(next) => {
            void window.genetta.setPipMode(next);
          }}
          onClose={() => {
            if (webState.isPip) {
              void window.genetta.setPipMode(false);
            }
            if (webState.isFullscreen) {
              void handleToggleFullscreen();
            }
            setLiveTvOpen(false);
          }}
          onToggleFullscreen={() => {
            void handleToggleFullscreen();
          }}
        />
      ) : appState.isIncognito || activeProfile ? (
        <HomeScreen
          profile={
            appState.isIncognito
              ? activeProfile
                ? { ...activeProfile, continueWatching: [] }
                : incognitoProfile
              : (activeProfile as ProfileSummary)
          }
          isIncognito={appState.isIncognito}
          hasMultipleProfiles={appState.profiles.length > 1}
          webState={webState}
          theme={appState.settings.theme}
          homeLayout={appState.settings.homeLayout}
          showClock={appState.settings.showClock}
          tourHighlight={homeTourOpen ? tourHighlight : null}
          onToggleTheme={handleToggleTheme}
          onToggleHomeLayout={handleToggleHomeLayout}
          onToggleIncognito={(next) => {
            void handleToggleIncognito(next);
          }}
          t={t}
          onOpenService={(s) => {
            void handleOpenService(s);
          }}
          onOpenRawUrl={(url) => {
            void handleOpenRawUrl(url);
          }}
          onResumeWatching={(item) => {
            void handleResumeWatching(item);
          }}
          onRemoveContinueWatching={(url) => {
            void handleRemoveContinueWatching(url);
          }}
          onLaunchPreset={(presetId) => {
            void handleLaunchMultiViewPreset(presetId);
          }}
          onDeletePreset={(presetId) => {
            void handleDeleteMultiViewPreset(presetId);
          }}
          onSwitchTab={(tabId) => {
            void window.genetta.switchTab(tabId);
          }}
          onCloseTab={(tabId) => {
            void window.genetta.closeTab(tabId);
          }}
          onControlTabMedia={(tabId, action) => {
            void window.genetta.controlTabMedia(tabId, action);
          }}
          onUpdateShortcuts={handleUpdateShortcuts}
          onOpenLiveTv={() => {
            setLocalPlayerOpen(false);
            setLiveTvOpen(true);
          }}
          onOpenLocalPlayer={() => {
            setLiveTvOpen(false);
            setLocalPlayerOpen(true);
          }}
          onSwitchProfile={() => {
            void handleSwitchProfile();
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onQuitApp={() => {
            void window.genetta.quitApp();
          }}
        />
      ) : (
        <ProfileSelector
          profiles={appState.profiles}
          theme={appState.settings.theme}
          onToggleTheme={handleToggleTheme}
          onEnterIncognito={() => {
            void handleToggleIncognito(true);
          }}
          t={t}
          onSelect={handleSelectProfile}
          onDelete={handleDeleteProfile}
          onUpdateProfile={handleUpdateProfile}
          onReorderProfiles={handleReorderProfiles}
          onCreateNew={() => setCreatingProfile(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onQuitApp={() => {
            void window.genetta.quitApp();
          }}
        />
      )}

      {homeTourOpen &&
        !webState.visible &&
        !settingsOpen &&
        (tourHighlight === 'mock-webbar' ||
          tourHighlight === 'mock-multiview' ||
          tourHighlight === 'mock-panel' ||
          tourHighlight === 'mock-pip') && (() => {
          const isMulti = tourHighlight === 'mock-multiview';
          const isPanel = tourHighlight === 'mock-panel';
          const isPipPreview = tourHighlight === 'mock-pip';
          const tourWebState: WebStatePayload = {
            visible: true,
            tabs: [
              {
                id: 'tour-tab-1',
                title: 'Stream A',
                url: 'https://example.media/watch',
                isHttps: true,
                isLoading: false,
                isAudible: false,
                isMuted: false,
                hasPlayedMedia: true,
                canGoBack: true,
                canGoForward: false,
              },
              {
                id: 'tour-tab-2',
                title: 'Audio B',
                url: 'https://example.media/audio',
                isHttps: true,
                isLoading: false,
                isAudible: true,
                isMuted: false,
                hasPlayedMedia: true,
                canGoBack: false,
                canGoForward: false,
              },
            ],
            activeTabId: 'tour-tab-1',
            maxTabs: appState.settings.maxTabs,
            barVisible: true,
            isFullscreen: false,
            isPip: false,
            isGamingMode: appState.isGamingMode,
            isIncognito: false,
            vpnStatus: 'unconfigured',
            warning: null,
            panelOpen: isPanel,
            webBarFocused: false,
            sleepTimerEndsAt: null,
            activeDomain: 'example.media',
            activeFilter: {
              brightness: 0.98,
              contrast: 1.1,
              saturate: 1.05,
              sharpness: 0.15,
              gamma: 1.04,
              warmth: 0.12,
              fitMode: 'contain',
            },
            multiView: {
              layout: isMulti ? 'pip-overlay' : 'single',
              panelOpen: isMulti,
              backgroundColor: '#0E121B',
              gap: 6,
              overlayCorner: 'bottom-right',
              overlaySize: 'medium',
              slots: isMulti
                ? [
                    { slotIndex: 0, tabId: 'tour-tab-1', x: 0, y: 0, width: 970, height: 760 },
                    {
                      slotIndex: 1,
                      tabId: 'tour-tab-2',
                      x: 680,
                      y: 560,
                      width: 270,
                      height: 160,
                      isOverlay: true,
                    },
                  ]
                : [],
            },
            blockedRequestsCount: 14,
            shieldEnabled: appState.settings.blockTrackers,
          };
          const noop = () => {};
          return (
            <div
              className="tour-stage-backdrop"
              aria-hidden="true"
              ref={(el) => {
                if (el) {
                  (el as HTMLDivElement & { inert: boolean }).inert = true;
                }
              }}
            >
              <WebBar
                webState={tourWebState}
                highlighted={tourHighlight === 'mock-webbar' || isPipPreview}
                t={t}
                onHome={noop}
                onNav={noop}
                onSwitchTab={noop}
                onCloseTab={noop}
                onNewTab={noop}
                onToggleMultiView={noop}
                onSoloAudio={noop}
                onUnmuteAll={noop}
                onTogglePanel={noop}
                onSetPip={noop}
                onPlayPause={noop}
                onToggleFullscreen={noop}
              />

              <div
                className={`tour-template-area ${isMulti || isPanel ? 'with-panel' : ''}`}
              >
                {isMulti ? (
                  <div className="tour-template-multiview">
                    <div className="tour-template-tile active">
                      <span className="tour-template-badge">Stream A</span>
                      <span className="tour-template-meta">1920×1080 · {t('multiview.soloAudio')}</span>
                    </div>
                    <div className="tour-template-pip-float tour-highlight">
                      <span className="tour-template-badge">Audio B</span>
                      <span className="tour-template-meta">Overlay</span>
                    </div>
                  </div>
                ) : isPipPreview ? (
                  <div className="tour-template-desktop">
                    <span className="tour-template-meta">Desktop Mode (SteamOS / Linux)</span>
                    <div className="tour-template-pip-window tour-highlight">
                      <div className="pip-bar">
                        <span className="pip-title">Stream A</span>
                      </div>
                      <div className="tour-template-pip-body">
                        <span className="tour-template-badge">▶ {t('web.pip')}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className={`tour-template-frame ${isPanel ? 'cinema' : ''}`}>
                    <span className="tour-template-play" aria-hidden="true">▶</span>
                    <span className="tour-template-badge">Stream A</span>
                    <span className="tour-template-meta">
                      {isPanel
                        ? '1920×1080 · 24 fps · Cinema OLED'
                        : '1920×1080 · Widevine · ♪ Audio B'}
                    </span>
                  </div>
                )}
              </div>

              {isMulti && (
                <MultiViewPanel
                  webState={tourWebState}
                  highlighted={true}
                  gamepadConnected={gamepadConnected}
                  t={t}
                  onSetLayout={noop}
                  onAssignSlot={noop}
                  onSwapSlots={noop}
                  onSoloAudio={noop}
                  onUnmuteAll={noop}
                  onToggleMute={noop}
                  onNewTab={noop}
                  onStyleChange={noop}
                  onSavePreset={async () => false}
                  onClose={noop}
                />
              )}

              {isPanel && (
                <MediaPanel
                  webState={tourWebState}
                  highlighted={true}
                  gamepadConnected={gamepadConnected}
                  t={t}
                  previewStats={{
                    hasVideo: true,
                    hasMedia: true,
                    paused: false,
                    muted: false,
                    volume: 1,
                    playbackRate: 1,
                    width: 1920,
                    height: 1080,
                    fps: 24,
                    suggestedHz: 48,
                    suggestedHzOptions: [48, 72],
                    totalFrames: 1440,
                    droppedFrames: 0,
                    decodeMode: 'hardware',
                    currentTime: 245,
                    duration: 5400,
                  }}
                  onControl={async () => {}}
                  onFilterChange={noop}
                  onApplyFilterAll={noop}
                  onSwitchTab={noop}
                  onToggleTabMute={noop}
                  onPauseAll={noop}
                  onSoloAudio={noop}
                  onUnmuteAll={noop}
                  onSetSleepTimer={noop}
                  onClose={noop}
                />
              )}
            </div>
          );
        })()}

      {homeTourOpen && !webState.visible && !settingsOpen && (
        <HomeTour
          t={t}
          isGamingMode={appState.isGamingMode}
          isKids={Boolean(activeProfile?.isKids)}
          onHighlightChange={setTourHighlight}
          onFinish={() => {
            void handleFinishHomeTour();
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          appState={appState}
          activeProfile={activeProfile}
          updateState={updateState}
          t={t}
          onUpdateSettings={handleUpdateSettings}
          onUpdateProfileLocale={handleUpdateProfileLocale}
          onUpdateProfileAppearance={handleUpdateProfileAppearance}
          onUpdateProfile={handleUpdateProfile}
          onClearProfileCache={handleClearProfileCache}
          onClearProfileData={handleClearProfileData}
          onImportVpn={handleImportVpn}
          onSetVpnEnabled={handleSetVpnEnabled}
          onRemoveVpn={handleRemoveVpn}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onReplayIntro={() => {
            setSettingsOpen(false);
            setReplayingIntro(true);
          }}
          onReplayTour={() => {
            setSettingsOpen(false);
            setHomeTourOpen(true);
          }}
          onAddToSteam={handleAddToSteam}
          onCheckUpdates={handleCheckUpdates}
          onInstallUpdate={handleInstallUpdate}
          onDeleteProfile={async (id) => {
            await handleDeleteProfile(id);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {updateBannerNode}

      <GamepadSelectPicker t={t} />

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
