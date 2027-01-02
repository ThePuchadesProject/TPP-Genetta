import { useEffect, useState } from 'react';
import type { WebStatePayload } from '../../shared/types.js';

type WebBarProps = {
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
  onToggleFollowYt?: () => void;
  onToggleWatchLaterYt?: () => void;
  onOpenChannels?: () => void;
  onOpenExternal?: () => void;
  onDismissGoogleNotice?: () => void;
  onDismissYtTip?: () => void;
  returnToChannels?: boolean;
  highlighted?: boolean;
}

export default function WebBar({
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
  onToggleFollowYt,
  onToggleWatchLaterYt,
  onOpenChannels,
  onOpenExternal,
  onDismissGoogleNotice,
  onDismissYtTip,
  returnToChannels = false,
  highlighted = false,
}: WebBarProps) {
  const [activeHint, setActiveHint] = useState<string | null>(null);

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
    <div className="web-bar-stack">
      <header
        className={`web-bar ${webState.webBarFocused ? 'gamepad-focused' : ''} ${highlighted ? 'tour-highlight' : ''}`}
        onMouseOver={(e) => {
          const btn = (e.target as Element).closest?.('button[data-bar-label]');
          setActiveHint(btn ? btn.getAttribute('data-bar-label') : null);
        }}
        onMouseLeave={() => setActiveHint(null)}
        onFocusCapture={(e) => {
          const btn = (e.target as Element).closest?.('button[data-bar-label]');
          if (btn) setActiveHint(btn.getAttribute('data-bar-label'));
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setActiveHint(null);
          }
        }}
      >
      <button
        type="button"
        className="web-bar-icon-btn"
        data-bar-label={returnToChannels ? t('channels.title') : t('web.home')}
        aria-label={returnToChannels ? t('channels.title') : t('web.home')}
        onClick={onHome}
      >
        {returnToChannels ? (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
            <path d="M9 12h11" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 10.5L12 3l9 7.5" />
            <path d="M5 9.5V20h14V9.5" />
          </svg>
        )}
      </button>
      <button
        type="button"
        className="web-bar-icon-btn"
        disabled={!activeTab?.canGoBack}
        onClick={() => onNav('back')}
        data-bar-label={t('common.back')}
        aria-label={t('common.back')}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>
      <button
        type="button"
        className="web-bar-icon-btn"
        disabled={!activeTab?.canGoForward}
        onClick={() => onNav('forward')}
        data-bar-label={t('common.forward')}
        aria-label={t('common.forward')}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
      <button
        type="button"
        className="web-bar-icon-btn"
        onClick={() => onNav('reload')}
        data-bar-label={t('common.reload')}
        aria-label={t('common.reload')}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <polyline points="21 3 21 9 15 9" />
        </svg>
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

      <span
        className={`web-bar-active-hint ${activeHint ? 'visible' : ''}`}
        aria-hidden="true"
      >
        {activeHint ?? ''}
      </span>

      {webState.activeYtChannel && !webState.isIncognito && onToggleFollowYt && (
        <button
          type="button"
          className={`web-bar-icon-btn web-follow-btn ${webState.activeYtChannel.isFollowed ? 'option-active' : ''}`}
          data-bar-label={
            webState.activeYtChannel.isFollowed
              ? t('web.followingChannel')
              : t('web.followChannel')
          }
          title={
            webState.activeYtChannel.isFollowed
              ? `${t('web.followingChannel')} · ${webState.activeYtChannel.title}`
              : `${t('web.followChannel')} · ${webState.activeYtChannel.title}`
          }
          aria-label={
            webState.activeYtChannel.isFollowed
              ? `${t('web.followingChannel')} ${webState.activeYtChannel.title}`
              : `${t('web.followChannel')} ${webState.activeYtChannel.title}`
          }
          onClick={onToggleFollowYt}
        >
          {webState.activeYtChannel.isFollowed ? (
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="8.5" cy="7" r="4" />
              <polyline points="17 11 19 13 23 9" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="8.5" cy="7" r="4" />
              <line x1="20" y1="8" x2="20" y2="14" />
              <line x1="23" y1="11" x2="17" y2="11" />
            </svg>
          )}
        </button>
      )}

      {webState.activeYtVideo && !webState.isIncognito && onToggleWatchLaterYt && (
        <button
          type="button"
          className={`web-bar-icon-btn web-follow-btn ${webState.activeYtVideo.isWatchLater ? 'option-active' : ''}`}
          data-bar-label={
            webState.activeYtVideo.isWatchLater
              ? t('web.savedVideo')
              : t('web.saveVideo')
          }
          title={
            webState.activeYtVideo.isWatchLater
              ? `${t('web.savedVideo')} · ${webState.activeYtVideo.title}`
              : `${t('web.saveVideo')} · ${webState.activeYtVideo.title}`
          }
          aria-label={
            webState.activeYtVideo.isWatchLater
              ? `${t('web.savedVideo')} ${webState.activeYtVideo.title}`
              : `${t('web.saveVideo')} ${webState.activeYtVideo.title}`
          }
          onClick={onToggleWatchLaterYt}
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill={webState.activeYtVideo.isWatchLater ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
        </button>
      )}

      {isMultiView && (
        <>
          <button
            type="button"
            className="web-bar-icon-btn"
            data-bar-label={t('multiview.soloAudioShort')}
            aria-label={t('multiview.soloAudioShort')}
            onClick={onSoloAudio}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
              <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z" />
              <path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
            </svg>
          </button>
          <button
            type="button"
            className="web-bar-icon-btn"
            data-bar-label={t('multiview.unmuteAll')}
            aria-label={t('multiview.unmuteAll')}
            onClick={onUnmuteAll}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          </button>
        </>
      )}

      <button
        type="button"
        className={`web-bar-icon-btn ${isMultiView || webState.multiView.panelOpen ? 'option-active' : ''}`}
        data-bar-label={t('multiview.button')}
        aria-label={t('multiview.button')}
        onClick={onToggleMultiView}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      </button>

      <button
        type="button"
        className={`web-bar-icon-btn ${webState.panelOpen ? 'option-active' : ''}`}
        data-bar-label={t('media.panelTitle')}
        aria-label={t('media.panelTitle')}
        onClick={onTogglePanel}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="4" y1="21" x2="4" y2="14" />
          <line x1="4" y1="10" x2="4" y2="3" />
          <line x1="12" y1="21" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12" y2="3" />
          <line x1="20" y1="21" x2="20" y2="16" />
          <line x1="20" y1="12" x2="20" y2="3" />
          <line x1="1" y1="14" x2="7" y2="14" />
          <line x1="9" y1="8" x2="15" y2="8" />
          <line x1="17" y1="16" x2="23" y2="16" />
        </svg>
      </button>

      {!webState.isGamingMode && (
        <button
          type="button"
          className="web-bar-icon-btn"
          disabled={isMultiView}
          data-bar-label={isMultiView ? t('multiview.pipDisabled') : t('web.pip')}
          title={isMultiView ? t('multiview.pipDisabled') : undefined}
          aria-label={isMultiView ? t('multiview.pipDisabled') : t('web.pip')}
          onClick={() => onSetPip(true)}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <rect x="12" y="11" width="7" height="5" rx="1" fill="currentColor" stroke="none" />
          </svg>
        </button>
      )}

      <button
        type="button"
        className="web-bar-icon-btn"
        data-bar-label={t('web.fullscreen')}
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
    </header>
      {webState.googleLoginBlocked ? (
        <div className="google-login-banner" role="alert">
          <span className="google-login-banner-text">
            {t('web.googleLoginNotice')}
          </span>
          <div className="google-login-banner-actions">
            {!webState.isIncognito && onOpenChannels && (
              <button
                type="button"
                className="google-banner-btn primary"
                onClick={onOpenChannels}
              >
                {t('web.googleLoginOpenChannels')}
              </button>
            )}
            {onOpenExternal && (
              <button
                type="button"
                className="google-banner-btn"
                onClick={onOpenExternal}
              >
                {t('web.googleLoginOpenBrowser')}
              </button>
            )}
            {onDismissGoogleNotice && (
              <button
                type="button"
                className="icon-btn"
                aria-label={t('common.close')}
                title={t('common.close')}
                onClick={onDismissGoogleNotice}
              >
                ✕
              </button>
            )}
          </div>
        </div>
      ) : webState.showYtTipBanner ? (
        <div className="yt-tip-banner" role="status">
          <span className="google-login-banner-text">
            {t('web.ytTipNotice')}
          </span>
          <div className="google-login-banner-actions">
            {onOpenChannels && (
              <button
                type="button"
                className="google-banner-btn primary"
                onClick={onOpenChannels}
              >
                {t('web.googleLoginOpenChannels')}
              </button>
            )}
            {onDismissYtTip && (
              <button
                type="button"
                className="icon-btn"
                aria-label={t('common.close')}
                title={t('common.close')}
                onClick={onDismissYtTip}
              >
                ✕
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
