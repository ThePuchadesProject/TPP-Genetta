import type { AppStatePayload } from '../../shared/types.js';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type SettingsVpnSectionProps = {
  t: TranslateFn;
  vpn: AppStatePayload['vpn'];
  vpnStatusLabel: string;
  vpnBusy: boolean;
  onToggleVpn: (enable: boolean) => void;
  onImportVpn: () => void;
  onRemoveVpn: () => void;
};

export default function SettingsVpnSection({
  t,
  vpn,
  vpnStatusLabel,
  vpnBusy,
  onToggleVpn,
  onImportVpn,
  onRemoveVpn,
}: SettingsVpnSectionProps) {
  const isConnected = vpn.status === 'connected';
  const isKillSwitchError = vpn.status === 'killswitch-error';
  const wantEnable = !isConnected && vpn.status !== 'connecting';

  let toggleLabel = t('vpn.connect');
  if (isConnected) {
    toggleLabel = t('vpn.disconnect');
  } else if (isKillSwitchError) {
    toggleLabel = t('vpn.reconnect');
  }

  return (
    <section className="setting-section">
      <div className="setting-row">
        <div className="setting-row-label">
          <strong>{t('vpn.title')}</strong>
          <span
            className={`field-hint ${isKillSwitchError ? 'vpn-status-error' : ''}`}
          >
            {vpnStatusLabel}
            {vpn.endpoint ? ` · ${vpn.endpoint}` : ''}
          </span>
          {vpn.address && <span className="field-hint">{vpn.address}</span>}
        </div>
        <div className="row-inline">
          {vpn.configured && (
            <button
              type="button"
              className={isConnected ? '' : 'primary'}
              disabled={vpnBusy || vpn.status === 'connecting'}
              onClick={() => onToggleVpn(wantEnable)}
            >
              {toggleLabel}
            </button>
          )}
          <button type="button" disabled={vpnBusy} onClick={onImportVpn}>
            {t('vpn.import')}
          </button>
          {vpn.configured && (
            <button
              type="button"
              className="danger"
              disabled={vpnBusy}
              onClick={onRemoveVpn}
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
  );
}
