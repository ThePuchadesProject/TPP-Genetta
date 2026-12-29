import type { WebStatePayload } from '../../shared/types.js';

interface WebBarProps {
  webState: WebStatePayload;
  t: (key: string, params?: Record<string, string | number>) => string;
  onHome: () => void;
  onNav: (action: 'back' | 'forward' | 'reload') => void;
  onSwitchTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onTogglePanel: () => void;
  onSetPip: (next: boolean) => void;
  onPlayPause: () => void;
  onToggleFullscreen: () => void;
}

export function WebBar({
  webState,
  t,
  onHome,
  onNav,
  onSwitchTab,
  onCloseTab,
  onTogglePanel,
  onSetPip,
  onPlayPause,
  onToggleFullscreen,
}: WebBarProps) {
  if (!webState.visible || webState.isFullscreen) {
    return null;
  }

  const activeTab = webState.tabs.find((tab) => tab.id === webState.activeTabId);

  if (webState.isPip) {
    return (
      <header className="pip-bar">
        <span className="pip-title" title={activeTab?.url}>
          {activeTab?.title ?? 'TPP Genetta'}
        </span>
        <div className="pip-actions">
          <button
            type="button"
            className="icon-btn pip-btn"
            title={t('controls.kbdPlayPause')}
            aria-label={t('controls.kbdPlayPause')}
            onClick={onPlayPause}
          >
            ⏯
          </button>
          <button
            type="button"
            className="icon-btn pip-btn"
            title={t('web.pipExit')}
            aria-label={t('web.pipExit')}
            onClick={() => onSetPip(false)}
          >
            ⤢
          </button>
          <button
            type="button"
            className="icon-btn pip-btn"
            title={t('web.fullscreen')}
            aria-label={t('web.fullscreen')}
            onClick={onToggleFullscreen}
          >
            ⛶
          </button>
        </div>
      </header>
    );
  }

  if (!webState.barVisible) {
    return null;
  }

  return (
    <header className="web-bar">
      <button type="button" className="web-nav-btn" onClick={onHome}>
        {t('web.home')}
      </button>
      <button
        type="button"
        className="icon-btn"
        disabled={!activeTab?.canGoBack}
        onClick={() => onNav('back')}
        title={t('common.back')}
        aria-label={t('common.back')}
      >
        ◀
      </button>
      <button
        type="button"
        className="icon-btn"
        disabled={!activeTab?.canGoForward}
        onClick={() => onNav('forward')}
        title={t('common.forward')}
        aria-label={t('common.forward')}
      >
        ▶
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={() => onNav('reload')}
        title={t('common.reload')}
        aria-label={t('common.reload')}
      >
        ↻
      </button>

      <div className="tab-strip">
        {webState.tabs.map((tab) => {
          const isActive = tab.id === webState.activeTabId;
          return (
            <div key={tab.id} className={`tab-item ${isActive ? 'active' : ''}`}>
              <button
                type="button"
                className="tab-item-main"
                title={tab.url}
                onClick={() => onSwitchTab(tab.id)}
              >
                {tab.title}
              </button>
              <button
                type="button"
                className="tab-item-close"
                title={t('tabs.closeTab')}
                aria-label={t('tabs.closeTab')}
                onClick={() => onCloseTab(tab.id)}
              >
                ✕
              </button>
            </div>
          );
        })}
        <span className="tab-counter">
          {webState.tabs.length}/{webState.maxTabs}
        </span>
      </div>

      {webState.warning === 'http' && (
        <span className="http-warning" title={t('common.warningHttp')}>
          HTTP
        </span>
      )}

      <button
        type="button"
        className={`web-nav-btn ${webState.panelOpen ? 'option-active' : ''}`}
        onClick={onTogglePanel}
      >
        {t('media.panelTitle')}
      </button>

      <button type="button" className="web-nav-btn" onClick={() => onSetPip(true)}>
        {t('web.pip')}
      </button>

      <button type="button" className="web-nav-btn" onClick={onToggleFullscreen}>
        {t('web.fullscreen')}
      </button>
    </header>
  );
}
