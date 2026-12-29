import type { WebStatePayload } from '../../shared/types.js';

interface WebBarProps {
  webState: WebStatePayload;
  isSteamOS: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
  onHome: () => void;
  onNav: (action: 'back' | 'forward' | 'reload') => void;
  onSwitchTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onToggleFullscreen: () => void;
  onOpenKeyboard: () => void;
}

export function WebBar({
  webState,
  isSteamOS,
  t,
  onHome,
  onNav,
  onSwitchTab,
  onCloseTab,
  onToggleFullscreen,
  onOpenKeyboard,
}: WebBarProps) {
  if (!webState.visible || !webState.barVisible || webState.isFullscreen) {
    return null;
  }

  const activeTab = webState.tabs.find((tab) => tab.id === webState.activeTabId);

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

      {isSteamOS && (
        <button
          type="button"
          className="icon-btn"
          title="Keyboard"
          aria-label="Keyboard"
          onClick={onOpenKeyboard}
        >
          ⌨
        </button>
      )}

      <button type="button" className="web-nav-btn" onClick={onToggleFullscreen}>
        {t('web.fullscreen')}
      </button>
    </header>
  );
}
