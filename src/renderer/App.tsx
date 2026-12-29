import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  AppStatePayload,
  CreateProfileInput,
  LocaleCode,
  ServiceShortcut,
  TextSize,
  WebStatePayload,
} from '../shared/types.js';
import { createTranslator } from './i18n';
import { activateFocused, moveSpatialFocus } from './input/spatialNav';
import { WelcomeFlow } from './components/WelcomeFlow';
import { ProfileSelector } from './components/ProfileSelector';
import { OnboardingWizard } from './components/OnboardingWizard';
import { HomeScreen } from './components/HomeScreen';
import { WebBar } from './components/WebBar';
import { SettingsModal } from './components/SettingsModal';

const EMPTY_WEB_STATE: WebStatePayload = {
  visible: false,
  tabs: [],
  activeTabId: null,
  maxTabs: 4,
  barVisible: true,
  isFullscreen: false,
  warning: null,
};

export function App() {
  const [appState, setAppState] = useState<AppStatePayload | null>(null);
  const [webState, setWebState] = useState<WebStatePayload>(EMPTY_WEB_STATE);
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const localeRef = useRef<LocaleCode>('en');
  const settingsOpenRef = useRef(false);
  const webVisibleRef = useRef(false);
  const isSteamOSRef = useRef(false);

  settingsOpenRef.current = settingsOpen;
  webVisibleRef.current = webState.visible;
  isSteamOSRef.current = Boolean(appState?.isSteamOS);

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

    const offApp = window.genetta.onAppStateChanged((next) => {
      setAppState(next);
    });
    const offWeb = window.genetta.onWebStateChanged((next) => {
      setWebState(next);
    });
    const offKids = window.genetta.onBlockedKids((payload) => {
      const tr = createTranslator(localeRef.current);
      showToast(tr('web.kidsBlocked', { domain: payload.domain }));
    });
    const offGamepad = window.genetta.onGamepadAction((action) => {
      if (webVisibleRef.current) return;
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
        activateFocused(isSteamOSRef.current);
        return;
      }
      if (action === 'back') {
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
        }
        return;
      }
      if (action === 'menu') {
        setSettingsOpen((prev) => !prev);
        return;
      }
      if (action === 'keyboard') {
        void window.genetta.openSteamKeyboard();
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
      offWeb();
      offKids();
      offGamepad();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const activeProfile = useMemo(() => {
    if (!appState || !appState.activeProfileId) return null;
    return appState.profiles.find((p) => p.id === appState.activeProfileId) ?? null;
  }, [appState]);

  const activeLocale: LocaleCode = activeProfile?.locale ?? appState?.settings.locale ?? 'en';
  localeRef.current = activeLocale;
  const t = useMemo(() => createTranslator(activeLocale), [activeLocale]);

  useEffect(() => {
    if (!appState) return;
    document.documentElement.dataset.textSize = appState.settings.textSize;
    document.documentElement.dataset.theme = appState.settings.theme;
    document.documentElement.dataset.animations = appState.settings.animationsEnabled
      ? 'on'
      : 'off';
  }, [appState]);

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
    if (appState.profiles.length === 0) {
      setCreatingProfile(true);
    }
  };

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    const updated = await window.genetta.updateSettings(patch);
    setAppState((prev) => (prev ? { ...prev, settings: updated } : prev));
  };

  const handleToggleTheme = () => {
    void handleUpdateSettings({
      theme: appState.settings.theme === 'dark' ? 'light' : 'dark',
    });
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

  const handleCreateProfile = async (input: CreateProfileInput) => {
    const res = await window.genetta.createProfile(input);
    setAppState(res.state);
    setCreatingProfile(false);
  };

  const handleSelectProfile = async (profileId: string, pin?: string) => {
    const res = await window.genetta.selectProfile(profileId, pin);
    if (res.ok && res.state) {
      setAppState(res.state);
    }
    return res;
  };

  const handleSwitchProfile = async () => {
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

  const handleClearProfileData = async (profileId: string) => {
    const res = await window.genetta.clearProfileData(profileId);
    if (res.ok) {
      showToast(t('settings.dataCleared'));
    }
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

  const handleToggleFullscreen = async () => {
    const entered = await window.genetta.toggleFullscreen();
    if (entered) {
      showToast(t('web.fullscreenHint'));
    }
  };

  if (webState.visible) {
    return (
      <>
        <WebBar
          webState={webState}
          isSteamOS={appState.isSteamOS}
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
          onToggleFullscreen={() => {
            void handleToggleFullscreen();
          }}
          onOpenKeyboard={() => {
            void window.genetta.openSteamKeyboard();
          }}
        />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (!appState.settings.onboardingCompleted) {
    return (
      <WelcomeFlow
        initialLocale={appState.settings.locale}
        initialTextSize={appState.settings.textSize}
        theme={appState.settings.theme}
        onToggleTheme={handleToggleTheme}
        onComplete={handleCompleteWelcome}
      />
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
          onComplete={handleCreateProfile}
        />
      ) : activeProfile ? (
        <HomeScreen
          profile={activeProfile}
          hasMultipleProfiles={appState.profiles.length > 1}
          webState={webState}
          theme={appState.settings.theme}
          onToggleTheme={handleToggleTheme}
          t={t}
          onOpenService={(s) => {
            void handleOpenService(s);
          }}
          onSwitchTab={(tabId) => {
            void window.genetta.switchTab(tabId);
          }}
          onCloseTab={(tabId) => {
            void window.genetta.closeTab(tabId);
          }}
          onUpdateShortcuts={handleUpdateShortcuts}
          onSwitchProfile={() => {
            void handleSwitchProfile();
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : (
        <ProfileSelector
          profiles={appState.profiles}
          theme={appState.settings.theme}
          onToggleTheme={handleToggleTheme}
          t={t}
          onSelect={handleSelectProfile}
          onDelete={handleDeleteProfile}
          onCreateNew={() => setCreatingProfile(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          appState={appState}
          activeProfile={activeProfile}
          t={t}
          onUpdateSettings={handleUpdateSettings}
          onUpdateProfileLocale={handleUpdateProfileLocale}
          onClearProfileData={handleClearProfileData}
          onAddToSteam={handleAddToSteam}
          onDeleteProfile={async (id) => {
            await handleDeleteProfile(id);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
