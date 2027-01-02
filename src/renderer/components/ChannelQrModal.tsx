import type { QrCompanionSessionInfo } from '../../shared/types.js';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type ChannelQrModalProps = {
  t: TranslateFn;
  busy: boolean;
  error: string;
  info: QrCompanionSessionInfo | null;
  onClose: () => void;
};

export default function ChannelQrModal({
  t,
  busy,
  error,
  info,
  onClose,
}: ChannelQrModalProps) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('channels.qrTitle')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel narrow channels-qr-modal">
        <div className="modal-header">
          <h2>{t('channels.qrTitle')}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('common.close')}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <p className="field-hint">{t('channels.qrSubtitle')}</p>

        {busy && <p className="field-hint">{t('common.loading')}</p>}
        {!busy && error && <p className="error-text">{error}</p>}
        {!busy && !error && info && (
          <div className="channels-qr-body">
            <div
              className="channels-qr-box"
              dangerouslySetInnerHTML={{ __html: info.qrSvg }}
            />
            <code className="channels-qr-url">{info.url}</code>
            <p className="field-hint">{t('channels.qrSameWifi')}</p>
            <p className="field-hint">{t('channels.qrLiveHint')}</p>
          </div>
        )}

        <div className="modal-footer">
          <button type="button" className="primary" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
