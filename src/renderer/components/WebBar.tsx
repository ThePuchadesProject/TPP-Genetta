import { useEffect } from 'react';
import type { WebStatePayload } from '../../shared/types.js';

interface WebBarProps {
  webState: WebStatePayload;
  t: (key: string, params?: Record<string, string | number>) => string;
  onHome: () => void;
  onNav: (action: 'back' | 'forward' | 'reload') => void;
  onSwitchTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
  onToggleMultiView: () => void;
  onSoloAudio: () => void;
  onUnmuteAll: () => void;
  onTogglePanel: () => void;
  onSetPip: (next: boolean) => void;
  onPlayPause: () => void;
  onToggleFullscreen: () => void;
  highlighted?: boolean;
}

export function WebBar({
  webState,
  t,
  onHome,
  onNav,
  onSwitchTab,
  onCloseTab,
  onNewTab,
  onToggleMultiView,
  onSoloAudio,
  onUnmuteAll,
  onTogglePanel,
  onSetPip,
  onPlayPause,
  onToggleFullscreen,
  highlighted = false,
}: WebBarProps) {
  useEffect(() => {
    if (!webState.activeTabId) return;
    document
      .querySelector('.tab-strip .tab-item.active')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [webState.activeTabId]);

  if (!webState.visible || webState.isFullscreen) {
    return null;
  }

  const activeTab = webState.tabs.find((tab) => tab.id === webState.activeTabId);

  if (webState.isPip) {
    return (
      <header className={`pip-bar ${webState.webBarFocused ? 'gamepad-focused' : ''}`}>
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
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polygon points="5 5 13 12 5 19 5 5" fill="currentColor" stroke="none" />
              <line x1="16" y1="6" x2="16" y2="18" />
              <line x1="20" y1="6" x2="20" y2="18" />
            </svg>
          </button>
          <button
            type="button"
            className="icon-btn pip-btn"
            title={t('web.pipExit')}
            aria-label={t('web.pipExit')}
            onClick={() => onSetPip(false)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <rect x="11" y="11" width="7" height="5" rx="1" fill="currentColor" stroke="none" />
              <polyline points="8 12 5 9 8 9" />
              <line x1="5" y1="9" x2="10" y2="14" />
            </svg>
          </button>
          <button
            type="button"
            className="icon-btn pip-btn"
            title={t('web.fullscreen')}
            aria-label={t('web.fullscreen')}
            onClick={onToggleFullscreen}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="4 9 4 4 9 4" />
              <polyline points="20 9 20 4 15 4" />
              <polyline points="4 15 4 20 9 20" />
              <polyline points="20 15 20 20 15 20" />
            </svg>
          </button>
        </div>
      </header>
    );
  }

  if (!webState.barVisible) {
    return null;
  }

  const isMultiView = webState.multiView.layout !== 'single';

  return (
    <header
      className={`web-bar ${webState.webBarFocused ? 'gamepad-focused' : ''} ${highlighted ? 'tour-highlight' : ''}`}
    >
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
                {(tab.isAudible || tab.isMuted) && (
                  <span className="tab-audio-dot" aria-hidden="true">
                    {tab.isMuted ? '🔇 ' : '♪ '}
                  </span>
                )}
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
        {webState.tabs.length < webState.maxTabs && (
          <button
            type="button"
            className="icon-btn"
            title={t('tabs.newTab')}
            aria-label={t('tabs.newTab')}
            onClick={onNewTab}
          >
            +
          </button>
        )}
        <span className="tab-counter">
          {webState.tabs.length}/{webState.maxTabs}
        </span>
      </div>

      {webState.isIncognito && (
        <span className="incognito-badge">{t('incognito.label')}</span>
      )}

      {(webState.vpnStatus === 'connected' ||
        webState.vpnStatus === 'killswitch-error') && (
        <span
          className={`vpn-badge ${webState.vpnStatus === 'killswitch-error' ? 'error' : ''}`}
          title={
            webState.vpnStatus === 'killswitch-error'
              ? t('vpn.statusKillswitch')
              : t('vpn.statusConnected')
          }
        >
          {webState.vpnStatus === 'killswitch-error' ? 'VPN !' : 'VPN'}
        </span>
      )}

      {webState.warning === 'http' && (
        <span className="http-warning" title={t('common.warningHttp')}>
          HTTP
        </span>
      )}

      {isMultiView && (
        <>
          <button type="button" className="web-nav-btn" onClick={onSoloAudio}>
            {t('multiview.soloAudioShort')}
          </button>
          <button type="button" className="web-nav-btn" onClick={onUnmuteAll}>
            {t('multiview.unmuteAll')}
          </button>
        </>
      )}

      <button
        type="button"
        className={`web-nav-btn ${isMultiView || webState.multiView.panelOpen ? 'option-active' : ''}`}
        onClick={onToggleMultiView}
      >
        {t('multiview.button')}
      </button>

      <button
        type="button"
        className={`web-nav-btn ${webState.panelOpen ? 'option-active' : ''}`}
        onClick={onTogglePanel}
      >
        {t('media.panelTitle')}
      </button>

      {!webState.isGamingMode && (
        <button
          type="button"
          className="web-nav-btn"
          disabled={isMultiView}
          title={isMultiView ? t('multiview.pipDisabled') : undefined}
          onClick={() => onSetPip(true)}
        >
          {t('web.pip')}
        </button>
      )}

      <button type="button" className="web-nav-btn" onClick={onToggleFullscreen}>
        {t('web.fullscreen')}
      </button>
    </header>
  );
}
