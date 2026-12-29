import type { WebStatePayload } from '../../shared/types.js';

interface WebBarProps {
  webState: WebStatePayload;
  t: (key: string, params?: Record<string, string | number>) => string;
  onHome: () => void;
  onNav: (action: 'back' | 'forward' | 'reload') => void;
  onToggleFullscreen: () => void;
  onHideBar: () => void;
}

export function WebBar({
  webState,
  t,
  onHome,
  onNav,
  onToggleFullscreen,
  onHideBar,
}: WebBarProps) {
  if (!webState.visible || !webState.barVisible) {
    return null;
  }

  return (
    <header className="web-bar">
      <button type="button" className="primary" onClick={onHome}>
        {t('web.home')}
      </button>
      <button
        type="button"
        disabled={!webState.canGoBack}
        onClick={() => onNav('back')}
        title={t('common.back')}
      >
        ◀
      </button>
      <button
        type="button"
        disabled={!webState.canGoForward}
        onClick={() => onNav('forward')}
        title={t('common.forward')}
      >
        ▶
      </button>
      <button type="button" onClick={() => onNav('reload')} title={t('common.reload')}>
        ↻
      </button>
      <div
        className={`web-bar-url ${webState.warning === 'http' ? 'insecure' : ''}`}
        title={webState.url}
      >
        {webState.warning === 'http' ? `⚠ HTTP · ${webState.url}` : webState.url}
      </div>
      <button type="button" onClick={onToggleFullscreen}>
        {webState.isFullscreen ? t('web.exitFullscreen') : t('web.fullscreen')}
      </button>
      <button type="button" onClick={onHideBar}>
        {t('web.hideBar')}
      </button>
    </header>
  );
}
