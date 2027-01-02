import type { WebStatePayload } from '../../shared/types.js';
import type { TourTarget } from './HomeTour';
import MediaPanel from './MediaPanel';
import MultiViewPanel from './MultiViewPanel';
import WebBar from './WebBar';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type TourMockStageProps = {
  tourHighlight: TourTarget;
  maxTabs: number;
  isGamingMode: boolean;
  blockTrackers: boolean;
  gamepadConnected: boolean;
  t: TranslateFn;
};

export default function TourMockStage({
  tourHighlight,
  maxTabs,
  isGamingMode,
  blockTrackers,
  gamepadConnected,
  t,
}: TourMockStageProps) {
  const isMulti = tourHighlight === 'mock-multiview';
  const isPanel = tourHighlight === 'mock-panel';
  const isPipPreview = tourHighlight === 'mock-pip';

  const tourWebState: WebStatePayload = {
    visible: true,
    tabs: [
      {
        id: 'tour-tab-1',
        title: 'Stream A',
        url: 'https://example.media/watch',
        isHttps: true,
        isLoading: false,
        isAudible: false,
        isMuted: false,
        hasPlayedMedia: true,
        canGoBack: true,
        canGoForward: false,
      },
      {
        id: 'tour-tab-2',
        title: 'Audio B',
        url: 'https://example.media/audio',
        isHttps: true,
        isLoading: false,
        isAudible: true,
        isMuted: false,
        hasPlayedMedia: true,
        canGoBack: false,
        canGoForward: false,
      },
    ],
    activeTabId: 'tour-tab-1',
    maxTabs,
    barVisible: true,
    isFullscreen: false,
    isPip: false,
    isGamingMode,
    isIncognito: false,
    vpnStatus: 'unconfigured',
    warning: null,
    panelOpen: isPanel,
    webBarFocused: false,
    sleepTimerEndsAt: null,
    activeDomain: 'example.media',
    activeFilter: {
      brightness: 0.98,
      contrast: 1.1,
      saturate: 1.05,
      sharpness: 0.15,
      gamma: 1.04,
      warmth: 0.12,
      blackLift: 0,
      fitMode: 'contain',
    },
    multiView: {
      layout: isMulti ? 'pip-overlay' : 'single',
      panelOpen: isMulti,
      backgroundColor: '#0E121B',
      gap: 6,
      overlayCorner: 'bottom-right',
      overlaySize: 'medium',
      slots: isMulti
        ? [
            { slotIndex: 0, tabId: 'tour-tab-1', x: 0, y: 0, width: 970, height: 760 },
            {
              slotIndex: 1,
              tabId: 'tour-tab-2',
              x: 680,
              y: 560,
              width: 270,
              height: 160,
              isOverlay: true,
            },
          ]
        : [],
    },
    blockedRequestsCount: 14,
    shieldEnabled: blockTrackers,
    googleLoginBlocked: false,
    activeYtChannel:
      tourHighlight === 'mock-webbar'
        ? {
            channelId: 'UCGenettaDemoChannel0001',
            title: 'Genetta Tech',
            isFollowed: true,
          }
        : null,
    activeYtVideo:
      tourHighlight === 'mock-webbar'
        ? {
            videoId: 'demoVid0001',
            channelId: 'UCGenettaDemoChannel0001',
            channelTitle: 'Genetta Tech',
            title: 'Demo Video',
            isWatchLater: false,
          }
        : null,
    showYtTipBanner: false,
  };

  const noop = () => {};

  let previewFrame = (
    <div className={`tour-template-frame ${isPanel ? 'cinema' : ''}`}>
      <span className="tour-template-play" aria-hidden="true">
        ▶
      </span>
      <span className="tour-template-badge">Stream A</span>
      <span className="tour-template-meta">
        {isPanel
          ? '1920×1080 · 24 fps · Cinema OLED'
          : '1920×1080 · Widevine · ♪ Audio B'}
      </span>
    </div>
  );

  if (isMulti) {
    previewFrame = (
      <div className="tour-template-multiview">
        <div className="tour-template-tile active">
          <span className="tour-template-badge">Stream A</span>
          <span className="tour-template-meta">
            1920×1080 · {t('multiview.soloAudio')}
          </span>
        </div>
        <div className="tour-template-pip-float tour-highlight">
          <span className="tour-template-badge">Audio B</span>
          <span className="tour-template-meta">Overlay</span>
        </div>
      </div>
    );
  } else if (isPipPreview) {
    previewFrame = (
      <div className="tour-template-desktop">
        <span className="tour-template-meta">Desktop Mode (SteamOS / Linux)</span>
        <div className="tour-template-pip-window tour-highlight">
          <div className="pip-bar">
            <span className="pip-title">Stream A</span>
          </div>
          <div className="tour-template-pip-body">
            <span className="tour-template-badge">▶ {t('web.pip')}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="tour-stage-backdrop"
      aria-hidden="true"
      ref={(el) => {
        if (el) {
          (el as HTMLDivElement & { inert: boolean }).inert = true;
        }
      }}
    >
      <WebBar
        webState={tourWebState}
        highlighted={tourHighlight === 'mock-webbar' || isPipPreview}
        t={t}
        onHome={noop}
        onNav={noop}
        onSwitchTab={noop}
        onCloseTab={noop}
        onNewTab={noop}
        onToggleMultiView={noop}
        onSoloAudio={noop}
        onUnmuteAll={noop}
        onTogglePanel={noop}
        onSetPip={noop}
        onPlayPause={noop}
        onToggleFullscreen={noop}
        onToggleFollowYt={noop}
        onToggleWatchLaterYt={noop}
      />

      <div className={`tour-template-area ${isMulti || isPanel ? 'with-panel' : ''}`}>
        {previewFrame}
      </div>

      {isMulti && (
        <MultiViewPanel
          webState={tourWebState}
          highlighted={true}
          gamepadConnected={gamepadConnected}
          t={t}
          onSetLayout={noop}
          onAssignSlot={noop}
          onSwapSlots={noop}
          onSoloAudio={noop}
          onUnmuteAll={noop}
          onToggleMute={noop}
          onNewTab={noop}
          onStyleChange={noop}
          onSavePreset={async () => false}
          onClose={noop}
        />
      )}

      {isPanel && (
        <MediaPanel
          webState={tourWebState}
          highlighted={true}
          gamepadConnected={gamepadConnected}
          t={t}
          previewStats={{
            hasVideo: true,
            hasMedia: true,
            paused: false,
            muted: false,
            volume: 1,
            playbackRate: 1,
            width: 1920,
            height: 1080,
            fps: 24,
            suggestedHz: 48,
            suggestedHzOptions: [48, 72],
            totalFrames: 1440,
            droppedFrames: 0,
            decodeMode: 'hardware',
            currentTime: 245,
            duration: 5400,
          }}
          onControl={async () => {}}
          onFilterChange={noop}
          onApplyFilterAll={noop}
          onSwitchTab={noop}
          onToggleTabMute={noop}
          onPauseAll={noop}
          onSoloAudio={noop}
          onUnmuteAll={noop}
          onSetSleepTimer={noop}
          onClose={noop}
        />
      )}
    </div>
  );
}
