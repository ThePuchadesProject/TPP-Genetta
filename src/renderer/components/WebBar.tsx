import type { WebStatePayload } from '../../shared/types.js';

interface WebBarProps {
  webState: WebStatePayload;
  t: (key: string, params?: Record<string, string | number>) => string;
  onHome: () => void;
  onNav: (action: 'back' | 'forward' | 'reload') => void;
  onSwitchTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onToggleFullscreen: () => void;
  onSetBarVisible: (visible: boolean) => void;
}

export function WebBar({
  webState,
  t,
  onHome,
  onNav,
  onSwitchTab,
  onCloseTab,
  onToggleFullscreen,
  onSetBarVisible,
}: WebBarProps) {
  if (!webState.visible) {
    return null;
  }

  if (!webState.barVisible) {
    if (webState.isFullscreen) {
      return null;
    }
    return (
      <div className="web-reveal-strip">
        <button
          type="button"
          className="web-reveal-btn"
          onClick={() => onSetBarVisible(true)}
        >
          ▼ {t('web.revealBar')}
        </button>
      </div>
    );
  }

  const activeTab = webState.tabs.find((tab) => tab.id === webState.activeTabId);

  return (
    <header className="web-bar">
      <button type="button" className="primary" onClick={onHome}>
        {t('web.home')}
      </button>
      <button
        type="button"
        disabled={!activeTab?.canGoBack}
        onClick={() => onNav('back')}
        title={t('common.back')}
      >
        ◀
      </button>
      <button
        type="button"
        disabled={!activeTab?.canGoForward}
        onClick={() => onNav('forward')}
        title={t('common.forward')}
      >
        ▶
      </button>
      <button type="button" onClick={() => onNav('reload')} title={t('common.reload')}>
        ↻
      </button>

      <div className="tab-strip">
        {webState.tabs.map((tab) => {
          const isActive = tab.id === webState.activeTabId;
          return (
            <div key={tab.id} className={`tab-pill ${isActive ? 'active' : ''}`}>
              <button
                type="button"
                className="tab-pill-main"
                title={tab.url}
                onClick={() => onSwitchTab(tab.id)}
              >
                {tab.title}
              </button>
              <button
                type="button"
                className="tab-pill-close"
                title={t('tabs.closeTab')}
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
        <span className="http-badge" title={t('common.warningHttp')}>
          ⚠ HTTP
        </span>
      )}

      <button type="button" onClick={onToggleFullscreen}>
        {webState.isFullscreen ? t('web.exitFullscreen') : t('web.fullscreen')}
      </button>
      <button type="button" onClick={() => onSetBarVisible(false)}>
        {t('web.hideBar')}
      </button>
    </header>
  );
}
