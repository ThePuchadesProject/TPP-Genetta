import { useEffect, useMemo, useState } from 'react';
import type {
  AppSettings,
  AppStatePayload,
  CreateProfileInput,
  ServiceShortcut,
  WebStatePayload,
} from '../shared/types.js';
import { createTranslator } from './i18n';
import { ProfileSelector } from './components/ProfileSelector';
import { OnboardingWizard } from './components/OnboardingWizard';
import { HomeScreen } from './components/HomeScreen';
import { WebBar } from './components/WebBar';
import { SettingsModal } from './components/SettingsModal';

const EMPTY_WEB_STATE: WebStatePayload = {
  visible: false,
  url: '',
  title: '',
  isHttps: true,
  isLoading: false,
  canGoBack: false,
  canGoForward: false,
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
      if (state.profiles.length === 0) {
        setCreatingProfile(true);
      }
    });

    const offWeb = window.genetta.onWebStateChanged((next) => {
      setWebState(next);
    });
    const offKids = window.genetta.onBlockedKids((payload) => {
      setAppState((curr) => {
        const locale = curr?.settings.locale ?? 'es';
        const tr = createTranslator(locale);
        showToast(tr('web.kidsBlocked', { domain: payload.domain }));
        return curr;
      });
    });

    return () => {
      mounted = false;
      offWeb();
      offKids();
    };
  }, []);

  useEffect(() => {
    if (!appState) return;
    document.documentElement.dataset.scale = appState.settings.uiScale;
    document.documentElement.dataset.animations = appState.settings.animationsEnabled
      ? 'on'
      : 'off';
  }, [appState]);

  const activeProfile = useMemo(() => {
    if (!appState || !appState.activeProfileId) return null;
    return appState.profiles.find((p) => p.id === appState.activeProfileId) ?? null;
  }, [appState]);

  const locale = appState?.settings.locale ?? 'es';
  const t = useMemo(() => createTranslator(locale), [locale]);

  if (!appState) {
    return <div className="centered-screen">...</div>;
  }

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    const updated = await window.genetta.updateSettings(patch);
    setAppState((prev) => (prev ? { ...prev, settings: updated } : prev));
  };

  const handleCreateProfile = async (input: CreateProfileInput) => {
    const res = await window.genetta.createProfile(input);
    const updatedSettings = await window.genetta.updateSettings({ locale: input.locale });
    setAppState({ ...res.state, settings: updatedSettings });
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

  const handleDeleteProfile = async (profileId: string) => {
    const res = await window.genetta.deleteProfile(profileId);
    setAppState(res.state);
    if (res.state.profiles.length === 0) {
      setCreatingProfile(true);
    }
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
    const res = await window.genetta.openWeb(shortcut.url);
    if (!res.ok) {
      if (res.error === 'kids-blocked') return;
      showToast(
        res.error === 'protocol' ? t('common.errorProtocol') : t('common.errorInvalidUrl'),
      );
      return;
    }
    if (res.isHttps === false) {
      showToast(t('common.warningHttp'));
    }
  };

  if (webState.visible) {
    return (
      <>
        <WebBar
          webState={webState}
          t={t}
          onHome={() => {
            void window.genetta.closeWeb();
          }}
          onNav={(action) => {
            void window.genetta.navWeb(action);
          }}
          onToggleFullscreen={() => {
            void window.genetta.toggleFullscreen();
          }}
          onHideBar={() => {
            void window.genetta.setWebBarVisible(false);
          }}
        />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  return (
    <>
      {creatingProfile ? (
        <OnboardingWizard
          initialLocale={appState.settings.locale}
          canCancel={appState.profiles.length > 0}
          onCancel={() => setCreatingProfile(false)}
          onComplete={handleCreateProfile}
        />
      ) : activeProfile ? (
        <HomeScreen
          profile={activeProfile}
          hasMultipleProfiles={appState.profiles.length > 1}
          t={t}
          onOpenService={(s) => {
            void handleOpenService(s);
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
          t={t}
          onSelect={handleSelectProfile}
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
          onDeleteProfile={handleDeleteProfile}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
