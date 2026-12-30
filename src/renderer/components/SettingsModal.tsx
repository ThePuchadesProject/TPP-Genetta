import { useEffect, useState } from 'react';
import { LOCALE_OPTIONS } from '../../shared/catalog.js';
import {
  ACCENT_PRESETS,
  MAX_TABS_OPTIONS,
  PROFILE_AVATAR_COLORS,
  PROFILE_AVATAR_ICONS,
  type AccentPreset,
  type AppSettings,
  type AppStatePayload,
  type HomeLayoutMode,
  type LocaleCode,
  type MaxTabsOption,
  type ProfileAvatarIcon,
  type ProfileStorageInfo,
  type ProfileSummary,
  type TextSize,
  type ThemeMode,
  type UiScaleMode,
  type UpdateProfileInput,
  type UpdateStatePayload,
  type VideoDecodeMode,
} from '../../shared/types.js';
import genettaLogo from '../../../assets/brand/genetta-2048.png';
import logotpp from '../../../assets/brand/logotpp.png';
import { ControllerSettings } from './ControllerSettings';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfileEditModal } from './ProfileEditModal';

interface SettingsModalProps {
  appState: AppStatePayload;
  activeProfile: ProfileSummary | null;
  updateState: UpdateStatePayload | null;
  t: (key: string, params?: Record<string, string | number>) => string;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onUpdateProfileLocale: (profileId: string, locale: LocaleCode) => Promise<void>;
  onUpdateProfileAppearance: (
    profileId: string,
    patch: { avatarColor?: string; avatarIcon?: ProfileAvatarIcon },
  ) => Promise<void>;
  onUpdateProfile: (
    profileId: string,
    input: UpdateProfileInput,
  ) => Promise<{ ok: boolean; error?: string }>;
  onClearProfileCache: (profileId: string) => Promise<void>;
  onClearProfileData: (profileId: string) => Promise<void>;
  onImportVpn: () => Promise<void>;
  onSetVpnEnabled: (enabled: boolean) => Promise<void>;
  onRemoveVpn: () => Promise<void>;
  onExportBackup: () => Promise<void>;
  onImportBackup: () => Promise<void>;
  onReplayIntro: () => void;
  onReplayTour: () => void;
  onAddToSteam: () => Promise<void>;
  onCheckUpdates: () => Promise<void>;
  onInstallUpdate: () => Promise<void>;
  onDeleteProfile: (profileId: string) => Promise<void>;
  onClose: () => void;
}

export function SettingsModal({
  appState,
  activeProfile,
  updateState,
  t,
  onUpdateSettings,
  onUpdateProfileLocale,
  onUpdateProfileAppearance,
  onUpdateProfile,
  onClearProfileCache,
  onClearProfileData,
  onImportVpn,
  onSetVpnEnabled,
  onRemoveVpn,
  onExportBackup,
  onImportBackup,
  onReplayIntro,
  onReplayTour,
  onAddToSteam,
  onCheckUpdates,
  onInstallUpdate,
  onDeleteProfile,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'general' | 'controls' | 'about'>('general');
  const [decodeChanged, setDecodeChanged] = useState(false);
  const [addingToSteam, setAddingToSteam] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [confirmingClearData, setConfirmingClearData] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editingProfileOpen, setEditingProfileOpen] = useState(false);
  const [vpnBusy, setVpnBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [storageInfo, setStorageInfo] = useState<ProfileStorageInfo | null>(null);
  const [diagnosticsCopied, setDiagnosticsCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { settings, versions, widevineStatus, vpn } = appState;
  const [subKeyDraft, setSubKeyDraft] = useState(settings.openSubtitlesApiKey);
  const [showSubKey, setShowSubKey] = useState(false);

  useEffect(() => {
    setSubKeyDraft(settings.openSubtitlesApiKey);
  }, [settings.openSubtitlesApiKey]);

  const refreshStorageInfo = async () => {
    if (!activeProfile || appState.isIncognito) {
      setStorageInfo(null);
      return;
    }
    const info = await window.genetta.getProfileStorageInfo(activeProfile.id);
    setStorageInfo(info);
  };

  useEffect(() => {
    if (!activeProfile || appState.isIncognito) {
      setStorageInfo(null);
      return;
    }
    let mounted = true;
    void window.genetta.getProfileStorageInfo(activeProfile.id).then((info) => {
      if (mounted) setStorageInfo(info);
    });
    return () => {
      mounted = false;
    };
  }, [activeProfile, appState.isIncognito, appState.vpn.configured]);

  useEffect(() => {
    const order: Array<'general' | 'controls' | 'about'> = ['general', 'controls', 'about'];
    const onGamepadTab = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail !== 'prev-tab' && detail !== 'next-tab') return;
      const delta = detail === 'next-tab' ? 1 : -1;
      setTab((curr) => order[(order.indexOf(curr) + delta + order.length) % order.length]);
    };
    window.addEventListener('genetta:settings-gamepad', onGamepadTab);
    return () => window.removeEventListener('genetta:settings-gamepad', onGamepadTab);
  }, []);

  const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const vpnStatusLabel = (() => {
    if (vpn.status === 'connected') return t('vpn.statusConnected');
    if (vpn.status === 'connecting') return t('vpn.statusConnecting');
    if (vpn.status === 'killswitch-error') return t('vpn.statusKillswitch');
    if (vpn.status === 'disconnected') return t('vpn.statusDisconnected');
    return t('vpn.statusUnconfigured');
  })();
  const cooldownSeconds = updateState
    ? Math.max(0, Math.ceil((updateState.cooldownUntil - nowMs) / 1000))
    : 0;

  useEffect(() => {
    if (!updateState || updateState.cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= updateState.cooldownUntil) {
        window.clearInterval(timer);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [updateState]);

  const updateStatusText = (() => {
    if (!updateState || updateState.status === 'idle') return '';
    if (updateState.status === 'checking') return t('updates.checking');
    if (updateState.status === 'up-to-date') return t('updates.upToDate');
    if (updateState.status === 'available') {
      return updateState.isSecurityUpdate
        ? t('updates.securityAvailable', { version: updateState.latestVersion ?? '' })
        : t('updates.available', { version: updateState.latestVersion ?? '' });
    }
    if (updateState.status === 'downloading') {
      return t('updates.downloading', { percent: updateState.progressPercent ?? 0 });
    }
    if (updateState.status === 'verifying') return t('updates.verifying');
    if (updateState.status === 'installing') return t('updates.installing');
    if (updateState.error === 'appimage-required') return t('updates.needAppImage');
    if (updateState.error === 'checksum-mismatch') return t('updates.checksumError');
    return t('updates.error');
  })();

  const handleDecodeChange = async (mode: VideoDecodeMode) => {
    await onUpdateSettings({ videoDecodeMode: mode });
    setDecodeChanged(true);
  };

  const handleClearCache = async () => {
    if (!activeProfile || clearingCache) return;
    setClearingCache(true);
    try {
      await onClearProfileCache(activeProfile.id);
      await refreshStorageInfo();
    } finally {
      setClearingCache(false);
    }
  };

  const handleConfirmClearData = async () => {
    if (!activeProfile) return;
    await onClearProfileData(activeProfile.id);
    setConfirmingClearData(false);
    await refreshStorageInfo();
  };

  const handleConfirmDelete = async () => {
    if (!activeProfile) return;
    await onDeleteProfile(activeProfile.id);
    setConfirmingDelete(false);
    onClose();
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-panel settings-modal">
        <div className="modal-header">
          <h2>{t('settings.title')}</h2>
          <button type="button" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>

        <div className="tabs-row">
          <button
            type="button"
            className={`tab-switch ${tab === 'general' ? 'active' : ''}`}
            onClick={() => setTab('general')}
          >
            {t('settings.tabGeneral')}
          </button>
          <button
            type="button"
            className={`tab-switch ${tab === 'controls' ? 'active' : ''}`}
            onClick={() => setTab('controls')}
          >
            {t('controls.tab')}
          </button>
          <button
            type="button"
            className={`tab-switch ${tab === 'about' ? 'active' : ''}`}
            onClick={() => setTab('about')}
          >
            {t('settings.tabAbout')}
          </button>
        </div>

        {tab === 'controls' ? (
          <ControllerSettings
            gamepad={settings.gamepad}
            shortcuts={settings.shortcuts}
            t={t}
            onUpdateGamepad={async (next) => {
              await onUpdateSettings({ gamepad: next });
            }}
            onUpdateShortcuts={async (next) => {
              await onUpdateSettings({ shortcuts: next });
            }}
          />
        ) : tab === 'general' ? (
          <div>
            <section className="setting-section">
              {activeProfile && (
                <div className="setting-row">
                  <label htmlFor="set-profile-locale">
                    {t('settings.profileLanguage')} ({activeProfile.name})
                  </label>
                  <select
                    id="set-profile-locale"
                    value={activeProfile.locale}
                    onChange={(e) => {
                      void onUpdateProfileLocale(activeProfile.id, e.target.value as LocaleCode);
                    }}
                  >
                    {LOCALE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.nativeName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="setting-row">
                <label htmlFor="set-locale">{t('settings.appLanguage')}</label>
                <select
                  id="set-locale"
                  value={settings.locale}
                  onChange={(e) => {
                    void onUpdateSettings({ locale: e.target.value as LocaleCode });
                  }}
                >
                  {LOCALE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.nativeName}
                    </option>
                  ))}
                </select>
              </div>

              {activeProfile && !appState.isIncognito && (
                <div className="setting-row setting-row-stack">
                  <div className="setting-row-label">
                    <span>{t('settings.profileAppearance')}</span>
                  </div>
                  <div className="avatar-picker-block">
                    <ProfileAvatar
                      name={activeProfile.name}
                      color={activeProfile.avatarColor}
                      icon={activeProfile.avatarIcon}
                      imageDataUrl={activeProfile.avatarImageDataUrl}
                      size="md"
                    />
                    <div className="avatar-picker-controls">
                      <div className="avatar-picker-row">
                        {PROFILE_AVATAR_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            className={`avatar-color-swatch ${activeProfile.avatarColor.toUpperCase() === hex ? 'active' : ''}`}
                            style={{ backgroundColor: hex }}
                            aria-label={hex}
                            onClick={() => {
                              void onUpdateProfileAppearance(activeProfile.id, {
                                avatarColor: hex,
                              });
                            }}
                          />
                        ))}
                      </div>
                      <div className="avatar-picker-row">
                        {PROFILE_AVATAR_ICONS.map((ic) => (
                          <button
                            key={ic}
                            type="button"
                            className={`avatar-icon-btn ${!activeProfile.avatarImageDataUrl && activeProfile.avatarIcon === ic ? 'active' : ''}`}
                            aria-label={ic}
                            onClick={() => {
                              void onUpdateProfileAppearance(activeProfile.id, {
                                avatarIcon: ic,
                              });
                            }}
                          >
                            <ProfileAvatar
                              name={activeProfile.name}
                              color={activeProfile.avatarColor}
                              icon={ic}
                              size="sm"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingProfileOpen(true)}
                    >
                      ✎ {t('profile.edit')}
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="setting-section">
              <div className="setting-row">
                <div className="setting-row-label">
                  <label htmlFor="set-ui-scale">{t('settings.uiScale')}</label>
                  <span className="field-hint">{t('settings.uiScaleHint')}</span>
                </div>
                <select
                  id="set-ui-scale"
                  value={settings.uiScale}
                  onChange={(e) => {
                    void onUpdateSettings({ uiScale: e.target.value as UiScaleMode });
                  }}
                >
                  <option value="auto">{t('settings.scaleAuto')}</option>
                  <option value="deck">{t('settings.scaleDeck')}</option>
                  <option value="tv-1080">{t('settings.scaleTv1080')}</option>
                  <option value="tv-4k">{t('settings.scaleTv4k')}</option>
                </select>
              </div>

              <div className="setting-row">
                <label htmlFor="set-text-size">{t('settings.textSize')}</label>
                <select
                  id="set-text-size"
                  value={settings.textSize}
                  onChange={(e) => {
                    void onUpdateSettings({ textSize: e.target.value as TextSize });
                  }}
                >
                  <option value="small">{t('settings.sizeSmall')}</option>
                  <option value="normal">{t('settings.sizeNormal')}</option>
                  <option value="large">{t('settings.sizeLarge')}</option>
                  <option value="xlarge">{t('settings.sizeXLarge')}</option>
                </select>
              </div>

              <div className="setting-row">
                <label htmlFor="set-theme">{t('settings.theme')}</label>
                <select
                  id="set-theme"
                  value={settings.theme}
                  onChange={(e) => {
                    void onUpdateSettings({ theme: e.target.value as ThemeMode });
                  }}
                >
                  <option value="dark">{t('settings.themeDark')}</option>
                  <option value="oled">{t('settings.themeOled')}</option>
                  <option value="light">{t('settings.themeLight')}</option>
                </select>
              </div>

              <div className="setting-row">
                <label>{t('settings.accentColor')}</label>
                <div className="accent-swatch-row">
                  {ACCENT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className={`avatar-color-swatch ${settings.accentPreset === preset.id ? 'active' : ''}`}
                      style={{ backgroundColor: preset.color }}
                      aria-label={preset.id}
                      onClick={() => {
                        void onUpdateSettings({
                          accentPreset: preset.id as AccentPreset,
                        });
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="setting-row">
                <label htmlFor="set-home-layout">{t('settings.homeLayout')}</label>
                <select
                  id="set-home-layout"
                  value={settings.homeLayout}
                  onChange={(e) => {
                    void onUpdateSettings({
                      homeLayout: e.target.value as HomeLayoutMode,
                    });
                  }}
                >
                  <option value="list">{t('settings.layoutList')}</option>
                  <option value="grid">{t('settings.layoutGrid')}</option>
                </select>
              </div>

              <div className="setting-row">
                <label htmlFor="set-show-clock">{t('settings.showClock')}</label>
                <input
                  id="set-show-clock"
                  type="checkbox"
                  checked={settings.showClock}
                  onChange={(e) => {
                    void onUpdateSettings({ showClock: e.target.checked });
                  }}
                />
              </div>

              {appState.profiles.length > 1 && (
                <div className="setting-row">
                  <label htmlFor="set-startup-profile">{t('settings.startupProfile')}</label>
                  <select
                    id="set-startup-profile"
                    value={settings.autoLoginProfileId ?? ''}
                    onChange={(e) => {
                      void onUpdateSettings({
                        autoLoginProfileId: e.target.value || null,
                      });
                    }}
                  >
                    <option value="">{t('settings.startupProfileAsk')}</option>
                    {appState.profiles
                      .filter((p) => !p.hasPin)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="setting-row">
                <label htmlFor="set-animations">{t('settings.animations')}</label>
                <input
                  id="set-animations"
                  type="checkbox"
                  checked={settings.animationsEnabled}
                  onChange={(e) => {
                    void onUpdateSettings({ animationsEnabled: e.target.checked });
                  }}
                />
              </div>

              <div className="setting-row">
                <label htmlFor="set-prevent-sleep">{t('settings.preventSleep')}</label>
                <input
                  id="set-prevent-sleep"
                  type="checkbox"
                  checked={settings.preventSleepDuringPlayback}
                  onChange={(e) => {
                    void onUpdateSettings({
                      preventSleepDuringPlayback: e.target.checked,
                    });
                  }}
                />
              </div>

              <div className="setting-row">
                <div className="setting-row-label">
                  <label htmlFor="set-restore-tabs">{t('settings.restoreTabs')}</label>
                  <span className="field-hint">{t('settings.restoreTabsHint')}</span>
                </div>
                <input
                  id="set-restore-tabs"
                  type="checkbox"
                  checked={settings.restoreTabsOnStartup}
                  onChange={(e) => {
                    void onUpdateSettings({
                      restoreTabsOnStartup: e.target.checked,
                    });
                  }}
                />
              </div>

              <div className="setting-row">
                <div className="setting-row-label">
                  <label htmlFor="set-max-tabs">{t('settings.maxTabs')}</label>
                  <span className="field-hint">{t('settings.maxTabsHint')}</span>
                </div>
                <select
                  id="set-max-tabs"
                  value={settings.maxTabs}
                  onChange={(e) => {
                    void onUpdateSettings({
                      maxTabs: Number(e.target.value) as MaxTabsOption,
                    });
                  }}
                >
                  {MAX_TABS_OPTIONS.map((count) => (
                    <option key={count} value={count}>
                      {count}
                    </option>
                  ))}
                </select>
              </div>

              <div className="setting-row">
                <div className="setting-row-label">
                  <label htmlFor="set-block-trackers">{t('settings.blockTrackers')}</label>
                  <span className="field-hint">{t('settings.blockTrackersHint')}</span>
                  {settings.blockTrackers && (
                    <span className="shield-badge inline">
                      <span aria-hidden="true">🛡</span>
                      <span>
                        {t('shield.active')} ·{' '}
                        {t('shield.blockedCount', {
                          count: appState.blockedRequestsCount,
                        })}
                      </span>
                    </span>
                  )}
                </div>
                <input
                  id="set-block-trackers"
                  type="checkbox"
                  checked={settings.blockTrackers}
                  onChange={(e) => {
                    void onUpdateSettings({
                      blockTrackers: e.target.checked,
                    });
                  }}
                />
              </div>

              <div className="setting-row">
                <div className="setting-row-label">
                  <label htmlFor="set-decode">{t('settings.videoDecode')}</label>
                  {decodeChanged && (
                    <span className="field-hint">{t('common.restartRequired')}</span>
                  )}
                </div>
                <select
                  id="set-decode"
                  value={settings.videoDecodeMode}
                  onChange={(e) => {
                    void handleDecodeChange(e.target.value as VideoDecodeMode);
                  }}
                >
                  <option value="hardware">{t('settings.decodeHardware')}</option>
                  <option value="software">{t('settings.decodeSoftware')}</option>
                </select>
              </div>

              <div className="setting-row" style={{ flexWrap: 'wrap', gap: '8px' }}>
                <div className="setting-row-label" style={{ flex: '1 1 220px' }}>
                  <label htmlFor="set-opensub-key">{t('settings.openSubtitlesKey')}</label>
                  <span className="field-hint">{t('settings.openSubtitlesKeyHint')}</span>
                </div>
                <div className="row-inline" style={{ flex: '1 1 260px' }}>
                  <input
                    id="set-opensub-key"
                    type={showSubKey ? 'text' : 'password'}
                    style={{ flex: 1, minWidth: 0 }}
                    value={subKeyDraft}
                    autoComplete="off"
                    placeholder="••••••••••••••••"
                    onChange={(e) => setSubKeyDraft(e.target.value)}
                    onBlur={() => {
                      const trimmed = subKeyDraft.trim();
                      if (trimmed !== settings.openSubtitlesApiKey) {
                        void onUpdateSettings({ openSubtitlesApiKey: trimmed });
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSubKey((v) => !v)}
                  >
                    {showSubKey ? t('settings.hideKey') : t('settings.showKey')}
                  </button>
                  <button
                    type="button"
                    className="primary"
                    disabled={subKeyDraft.trim() === settings.openSubtitlesApiKey}
                    onClick={() => {
                      void onUpdateSettings({ openSubtitlesApiKey: subKeyDraft.trim() });
                    }}
                  >
                    {t('common.save')}
                  </button>
                </div>
              </div>
            </section>

            <section className="setting-section">
              <div className="setting-row">
                <div className="setting-row-label">
                  <span>{t('updates.title')} (v{versions.app})</span>
                  {updateStatusText && (
                    <span className="field-hint">{updateStatusText}</span>
                  )}
                </div>
                <div className="row-inline">
                  {updateState?.status === 'available' && (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => {
                        if (updateState.canAutoInstall) {
                          void onInstallUpdate();
                        } else {
                          void window.genetta.openExternalLink('releases');
                        }
                      }}
                    >
                      {updateState.canAutoInstall ? t('updates.updateNow') : t('about.viewReleases')}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={
                      cooldownSeconds > 0 ||
                      updateState?.status === 'checking' ||
                      updateState?.status === 'downloading' ||
                      updateState?.status === 'verifying' ||
                      updateState?.status === 'installing'
                    }
                    onClick={() => {
                      setNowMs(Date.now());
                      void onCheckUpdates();
                    }}
                  >
                    {cooldownSeconds > 0
                      ? t('updates.checkCooldown', { seconds: cooldownSeconds })
                      : t('updates.checkNow')}
                  </button>
                </div>
              </div>

              <div className="setting-row">
                <label htmlFor="set-auto-updates">{t('updates.autoCheck')}</label>
                <input
                  id="set-auto-updates"
                  type="checkbox"
                  checked={settings.autoCheckUpdates}
                  onChange={(e) => {
                    void onUpdateSettings({ autoCheckUpdates: e.target.checked });
                  }}
                />
              </div>
            </section>

            {activeProfile && !appState.isIncognito && (
              <section className="setting-section">
                <div className="setting-row">
                  <div className="setting-row-label">
                    <strong>{t('vpn.title')}</strong>
                    <span
                      className={`field-hint ${vpn.status === 'killswitch-error' ? 'vpn-status-error' : ''}`}
                    >
                      {vpnStatusLabel}
                      {vpn.endpoint ? ` · ${vpn.endpoint}` : ''}
                    </span>
                    {vpn.address && (
                      <span className="field-hint">{vpn.address}</span>
                    )}
                  </div>
                  <div className="row-inline">
                    {vpn.configured && (
                      <button
                        type="button"
                        className={vpn.status === 'connected' ? '' : 'primary'}
                        disabled={vpnBusy || vpn.status === 'connecting'}
                        onClick={() => {
                          setVpnBusy(true);
                          const wantEnable =
                            vpn.status !== 'connected' && vpn.status !== 'connecting';
                          void onSetVpnEnabled(wantEnable).finally(() =>
                            setVpnBusy(false),
                          );
                        }}
                      >
                        {vpn.status === 'connected'
                          ? t('vpn.disconnect')
                          : vpn.status === 'killswitch-error'
                            ? t('vpn.reconnect')
                            : t('vpn.connect')}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={vpnBusy}
                      onClick={() => {
                        setVpnBusy(true);
                        void onImportVpn().finally(() => setVpnBusy(false));
                      }}
                    >
                      {t('vpn.import')}
                    </button>
                    {vpn.configured && (
                      <button
                        type="button"
                        className="danger"
                        disabled={vpnBusy}
                        onClick={() => {
                          setVpnBusy(true);
                          void onRemoveVpn().finally(() => setVpnBusy(false));
                        }}
                      >
                        {t('vpn.remove')}
                      </button>
                    )}
                  </div>
                </div>
                <p className="field-hint" style={{ margin: 0 }}>
                  {t('vpn.notice')}
                </p>
                {vpn.configured && !vpn.pinProtected && (
                  <p className="field-hint" style={{ margin: 0 }}>
                    {t('vpn.noPinHint')}
                  </p>
                )}
                {!vpn.binaryAvailable && (
                  <p className="field-hint vpn-status-error" style={{ margin: 0 }}>
                    {t('vpn.binaryMissing')}
                  </p>
                )}
              </section>
            )}

            {appState.isSteamOS && (
              <section className="setting-section">
                <div className="setting-row">
                  <div className="setting-row-label">
                    <span>Steam</span>
                    <span className="field-hint">{t('settings.addToSteamHint')}</span>
                  </div>
                  <button
                    type="button"
                    className={appState.isAddedToSteam ? '' : 'primary'}
                    disabled={appState.isAddedToSteam || addingToSteam}
                    onClick={() => {
                      setAddingToSteam(true);
                      void onAddToSteam().finally(() => setAddingToSteam(false));
                    }}
                  >
                    {appState.isAddedToSteam
                      ? t('settings.addedToSteam')
                      : t('settings.addToSteam')}
                  </button>
                </div>
              </section>
            )}

            <section className="setting-section">
              <div className="setting-row">
                <div className="setting-row-label">
                  <strong>{t('backup.title')}</strong>
                  <span className="field-hint">{t('backup.hint')}</span>
                </div>
                <div className="row-inline">
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => {
                      setBackupBusy(true);
                      void onExportBackup().finally(() => setBackupBusy(false));
                    }}
                  >
                    {t('backup.export')}
                  </button>
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => {
                      setBackupBusy(true);
                      void onImportBackup().finally(() => setBackupBusy(false));
                    }}
                  >
                    {t('backup.import')}
                  </button>
                </div>
              </div>
            </section>

            {activeProfile && !appState.isIncognito && storageInfo && (
              <section className="setting-section">
                <strong style={{ fontSize: '0.95rem' }}>{t('storage.title')}</strong>
                <dl className="stats-grid">
                  <dt>{t('storage.shortcuts')}</dt>
                  <dd>{storageInfo.shortcutsCount}</dd>
                  <dt>{t('storage.filters')}</dt>
                  <dd>{storageInfo.filtersCount}</dd>
                  <dt>{t('storage.continue')}</dt>
                  <dd>{storageInfo.continueWatchingCount}</dd>
                  <dt>{t('storage.vpn')}</dt>
                  <dd>
                    {storageInfo.vpnConfigured
                      ? storageInfo.vpnPinProtected
                        ? t('storage.vpnPin')
                        : t('storage.vpnLocal')
                      : t('common.none')}
                  </dd>
                  <dt>{t('storage.partition')}</dt>
                  <dd>{formatBytes(storageInfo.partitionBytes)}</dd>
                </dl>
              </section>
            )}

            {activeProfile && (
              <section className="setting-section">
                {!confirmingDelete && !confirmingClearData && (
                  <div className="row-inline" style={{ flexWrap: 'wrap' }}>
                    {!appState.isIncognito && (
                      <button
                        type="button"
                        disabled={clearingCache}
                        onClick={() => {
                          void handleClearCache();
                        }}
                      >
                        {t('settings.clearCache')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmingDelete(false);
                        setConfirmingClearData(true);
                      }}
                    >
                      {t('settings.clearData')} ({activeProfile.name})
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        setConfirmingClearData(false);
                        setConfirmingDelete(true);
                      }}
                    >
                      {t('settings.deleteProfile')} ({activeProfile.name})
                    </button>
                  </div>
                )}

                {confirmingClearData && (
                  <div className="inline-confirm">
                    <p className="muted-text">
                      {t('settings.clearDataConfirm', { name: activeProfile.name })}
                    </p>
                    <div className="modal-footer">
                      <button type="button" onClick={() => setConfirmingClearData(false)}>
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => {
                          void handleConfirmClearData();
                        }}
                      >
                        {t('settings.clearDataAction')}
                      </button>
                    </div>
                  </div>
                )}

                {confirmingDelete && (
                  <div className="inline-confirm">
                    <p className="muted-text">
                      {t('profile.deleteConfirm', { name: activeProfile.name })}
                    </p>
                    <div className="modal-footer">
                      <button type="button" onClick={() => setConfirmingDelete(false)}>
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => {
                          void handleConfirmDelete();
                        }}
                      >
                        {t('common.delete')}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="brand-row">
              <img src={genettaLogo} alt="TPP Genetta" className="about-logo" />
              <div>
                <h3 style={{ margin: 0 }}>{t('app.name')}</h3>
                <p className="muted-text" style={{ marginTop: '4px' }}>
                  {t('about.description')}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <h4 style={{ margin: '0 0 4px 0' }}>{t('about.whatIsTitle')}</h4>
                <p className="muted-text" style={{ margin: 0 }}>
                  {t('about.whatIsBody')}
                </p>
              </div>

              <div className="about-features-grid">
                {[
                  { title: 'about.featHubTitle', body: 'about.featHubBody' },
                  { title: 'about.featMultiViewTitle', body: 'about.featMultiViewBody' },
                  { title: 'about.featFiltersTitle', body: 'about.featFiltersBody' },
                  { title: 'about.featControlsTitle', body: 'about.featControlsBody' },
                  { title: 'about.featPrivacyTitle', body: 'about.featPrivacyBody' },
                  { title: 'about.featEngineTitle', body: 'about.featEngineBody' },
                ].map((feat) => (
                  <div key={feat.title} className="about-feature-card">
                    <h4>{t(feat.title)}</h4>
                    <p className="muted-text">{t(feat.body)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="about-creator-card">
              <div className="brand-row">
                <img
                  src={logotpp}
                  alt="ThePuchadesProject"
                  className="about-creator-logo"
                />
                <div className="about-creator-head">
                  <h4 style={{ margin: 0 }}>{t('about.creatorTitle')}</h4>
                  <span className="field-hint">
                    José Luis Puchades Nova · {t('about.creatorRole')}
                  </span>
                </div>
              </div>
              <p className="muted-text" style={{ margin: 0 }}>
                {t('about.creatorBio')}
              </p>
              <div className="row-inline">
                <button
                  type="button"
                  onClick={() => {
                    void window.genetta.openExternalLink('github');
                  }}
                >
                  GitHub
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void window.genetta.openExternalLink('linkedin');
                  }}
                >
                  LinkedIn
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void window.genetta.openExternalLink('website');
                  }}
                >
                  thepuchadesproject.com
                </button>
              </div>
            </div>

            <dl className="about-grid">
              <dt>{t('about.version')}</dt>
              <dd>{versions.app}</dd>
              <dt>{t('about.engine')}</dt>
              <dd>
                Electron {versions.electron} / Chrome {versions.chrome}
              </dd>
              <dt>{t('about.widevine')}</dt>
              <dd>{widevineStatus.version ?? widevineStatus.state}</dd>
              <dt>{t('about.license')}</dt>
              <dd>GPL-3.0-or-later</dd>
              <dt>{t('about.author')}</dt>
              <dd>José Luis Puchades Nova · ThePuchadesProject</dd>
            </dl>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h4 style={{ margin: 0 }}>{t('about.feedbackTitle')}</h4>
              <div className="row-inline">
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    void window.genetta.openIssuesPage();
                  }}
                >
                  {t('about.reportIssue')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void window.genetta.copyDiagnostics().then(() => {
                      setDiagnosticsCopied(true);
                      window.setTimeout(() => setDiagnosticsCopied(false), 2500);
                    });
                  }}
                >
                  {diagnosticsCopied
                    ? t('about.diagnosticsCopied')
                    : t('about.copyDiagnostics')}
                </button>
                <button type="button" onClick={onReplayIntro}>
                  {t('about.replayIntro')}
                </button>
                <button type="button" onClick={onReplayTour}>
                  {t('about.replayTour')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void window.genetta.openExternalLink('releases');
                  }}
                >
                  {t('about.viewReleases')}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <p className="field-hint" style={{ margin: 0 }}>
                {t('about.networkNotice')}
              </p>
              <p className="field-hint" style={{ margin: 0 }}>
                {t('about.securityNote')}
              </p>
              <p className="field-hint" style={{ margin: 0 }}>
                {t('about.nonAffiliation')}
              </p>
            </div>
          </div>
        )}
      </div>

      {editingProfileOpen && activeProfile && !appState.isIncognito && (
        <ProfileEditModal
          profile={activeProfile}
          isUnlockedActive={true}
          t={t}
          onSave={onUpdateProfile}
          onClose={() => setEditingProfileOpen(false)}
        />
      )}
    </div>
  );
}
