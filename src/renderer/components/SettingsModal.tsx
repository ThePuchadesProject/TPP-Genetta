import { useState } from 'react';
import { LOCALE_OPTIONS } from '../../shared/catalog.js';
import type {
  AppSettings,
  AppStatePayload,
  LocaleCode,
  ProfileSummary,
  UiScale,
  VideoDecodeMode,
} from '../../shared/types.js';
import logotpp from '../../../assets/brand/logotpp.png';

interface SettingsModalProps {
  appState: AppStatePayload;
  activeProfile: ProfileSummary | null;
  t: (key: string, params?: Record<string, string | number>) => string;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onUpdateProfileLocale: (profileId: string, locale: LocaleCode) => Promise<void>;
  onClearProfileData: (profileId: string) => Promise<void>;
  onDeleteProfile: (profileId: string) => Promise<void>;
  onClose: () => void;
}

export function SettingsModal({
  appState,
  activeProfile,
  t,
  onUpdateSettings,
  onUpdateProfileLocale,
  onClearProfileData,
  onDeleteProfile,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'general' | 'about'>('general');
  const [decodeChanged, setDecodeChanged] = useState(false);
  const [confirmingClearData, setConfirmingClearData] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const { settings, versions, widevineStatus } = appState;

  const handleDecodeChange = async (mode: VideoDecodeMode) => {
    await onUpdateSettings({ videoDecodeMode: mode });
    setDecodeChanged(true);
  };

  const handleConfirmClearData = async () => {
    if (!activeProfile) return;
    await onClearProfileData(activeProfile.id);
    setConfirmingClearData(false);
  };

  const handleConfirmDelete = async () => {
    if (!activeProfile) return;
    await onDeleteProfile(activeProfile.id);
    setConfirmingDelete(false);
    onClose();
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-panel">
        <div className="modal-header">
          <h2>{t('settings.title')}</h2>
          <button type="button" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>

        <div className="tabs-row">
          <button
            type="button"
            className={tab === 'general' ? 'primary' : ''}
            onClick={() => setTab('general')}
          >
            {t('settings.tabGeneral')}
          </button>
          <button
            type="button"
            className={tab === 'about' ? 'primary' : ''}
            onClick={() => setTab('about')}
          >
            {t('settings.tabAbout')}
          </button>
        </div>

        {tab === 'general' ? (
          <>
            {activeProfile && (
              <div className="field">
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

            <div className="field">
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

            <div className="field">
              <label htmlFor="set-scale">{t('settings.uiScale')}</label>
              <select
                id="set-scale"
                value={settings.uiScale}
                onChange={(e) => {
                  void onUpdateSettings({ uiScale: e.target.value as UiScale });
                }}
              >
                <option value="deck">{t('settings.scaleDeck')}</option>
                <option value="tv-1080">{t('settings.scaleTv1080')}</option>
                <option value="tv-4k">{t('settings.scaleTv4k')}</option>
              </select>
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={settings.animationsEnabled}
                onChange={(e) => {
                  void onUpdateSettings({ animationsEnabled: e.target.checked });
                }}
              />
              <span>{t('settings.animations')}</span>
            </label>

            <div className="field">
              <label htmlFor="set-decode">{t('settings.videoDecode')}</label>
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
              {decodeChanged && (
                <span className="field-hint">{t('common.restartRequired')}</span>
              )}
            </div>

            {activeProfile && !confirmingDelete && !confirmingClearData && (
              <div
                className="modal-footer"
                style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}
              >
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

            {activeProfile && confirmingClearData && (
              <div className="modal-panel" style={{ background: 'var(--bg)' }}>
                <p style={{ margin: 0 }}>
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

            {activeProfile && confirmingDelete && (
              <div className="modal-panel" style={{ background: 'var(--bg)' }}>
                <p style={{ margin: 0 }}>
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
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="brand-row" style={{ gap: '1rem' }}>
              <img src={logotpp} alt="ThePuchadesProject" className="about-logo" />
              <div>
                <h3 style={{ margin: 0 }}>{t('app.name')}</h3>
                <p
                  style={{
                    margin: '0.25rem 0 0 0',
                    color: 'var(--text-muted)',
                    fontSize: '0.9rem',
                  }}
                >
                  {t('about.description')}
                </p>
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
              <dd>ThePuchadesProject (thepuchadesproject.com)</dd>
            </dl>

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
        )}
      </div>
    </div>
  );
}
