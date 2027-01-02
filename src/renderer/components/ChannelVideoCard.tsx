import { useState } from 'react';
import type { YtFeedVideo } from '../../shared/types.js';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type ChannelVideoCardProps = {
  video: YtFeedVideo;
  t: TranslateFn;
  channelAvatarUrl?: string;
  isWatched: boolean;
  isSaved: boolean;
  showWatchLater: boolean;
  isChannelFollowed?: boolean;
  onFollowChannel?: (channelId: string) => void;
  onWatch: (video: YtFeedVideo) => void;
  onToggleWatchLater?: (video: YtFeedVideo) => void;
  onSelectChannel?: (channelId: string) => void;
  onRemoveFromHistory?: (videoId: string) => void;
};

export function getChannelMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function getChannelAvatarColor(channelId: string): string {
  let hash = 0;
  for (let i = 0; i < channelId.length; i++) {
    hash = (hash * 31 + channelId.charCodeAt(i)) % 360;
  }
  return `hsl(${Math.abs(hash)}, 52%, 38%)`;
}

function formatRelativeTime(publishedAt: number, t: TranslateFn): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - publishedAt) / 60_000));
  if (diffMin < 60) return t('channels.timeMinutes', { n: Math.max(1, diffMin) });

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return t('channels.timeHours', { n: diffHours });

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return t('channels.timeDays', { n: diffDays });

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return t('channels.timeMonths', { n: diffMonths });

  return t('channels.timeYears', { n: Math.floor(diffMonths / 12) });
}

function formatViews(views?: number): string | null {
  if (views === undefined || !Number.isFinite(views)) return null;
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)}K`;
  return String(views);
}

export default function ChannelVideoCard({
  video,
  t,
  channelAvatarUrl,
  isWatched,
  isSaved,
  showWatchLater,
  isChannelFollowed = true,
  onFollowChannel,
  onWatch,
  onToggleWatchLater,
  onSelectChannel,
  onRemoveFromHistory,
}: ChannelVideoCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const viewsText = formatViews(video.views);
  const avatarBg = getChannelAvatarColor(video.channelId);
  const monogram = getChannelMonogram(video.channelTitle || video.channelId);
  const showAvatarImg = Boolean(channelAvatarUrl && !imgFailed);
  const metaText = viewsText
    ? `${t('channels.views', { n: viewsText })} · ${formatRelativeTime(video.publishedAt, t)}`
    : formatRelativeTime(video.publishedAt, t);

  const watchLaterLabel = isSaved
    ? t('channels.removeWatchLater')
    : t('channels.saveWatchLater');

  const avatarInner = showAvatarImg ? (
    <img src={channelAvatarUrl} alt="" onError={() => setImgFailed(true)} />
  ) : (
    monogram
  );

  return (
    <article className="channel-video-card">
      <div className="channel-video-thumb-wrap">
        <button
          type="button"
          className="channel-video-thumb-btn"
          title={video.title}
          onClick={() => onWatch(video)}
        >
          <div className="channel-video-thumb">
            <img src={video.thumbnailUrl} alt={video.title} loading="lazy" />
            {isWatched && (
              <span
                className="channel-watched-badge"
                aria-label={t('channels.tabHistory')}
              >
                ✓
              </span>
            )}
            {video.title.length > 44 && (
              <div className="channel-video-title-overlay" aria-hidden="true">
                {video.title}
              </div>
            )}
          </div>
        </button>

        {showWatchLater && onToggleWatchLater && (
          <button
            type="button"
            className={`channel-watch-later-btn ${isSaved ? 'saved' : ''}`}
            title={watchLaterLabel}
            aria-label={watchLaterLabel}
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatchLater(video);
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="15"
              height="15"
              fill={isSaved ? 'currentColor' : 'none'}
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

        {onRemoveFromHistory && (
          <button
            type="button"
            className="channel-watch-later-btn"
            title={t('channels.removeFromHistory')}
            aria-label={t('channels.removeFromHistory')}
            onClick={(e) => {
              e.stopPropagation();
              onRemoveFromHistory(video.videoId);
            }}
          >
            ✕
          </button>
        )}
      </div>

      <div className="channel-video-body">
        {onSelectChannel ? (
          <button
            type="button"
            className="channel-video-avatar"
            style={{ backgroundColor: avatarBg }}
            title={video.channelTitle}
            aria-label={video.channelTitle}
            onClick={() => onSelectChannel(video.channelId)}
          >
            {avatarInner}
          </button>
        ) : (
          <span
            className="channel-video-avatar"
            style={{ backgroundColor: avatarBg }}
            aria-hidden="true"
          >
            {avatarInner}
          </span>
        )}

        <div className="channel-video-info">
          <button
            type="button"
            className="channel-video-title-btn"
            title={video.title}
            onClick={() => onWatch(video)}
          >
            <h3 className="channel-video-title">{video.title}</h3>
          </button>

          <div className="channel-video-channel-row">
            {onSelectChannel ? (
              <button
                type="button"
                className="channel-video-channel-btn"
                onClick={() => onSelectChannel(video.channelId)}
              >
                {video.channelTitle}
              </button>
            ) : (
              <p className="channel-video-channel">{video.channelTitle}</p>
            )}
            {!isChannelFollowed && onFollowChannel && (
              <button
                type="button"
                className="channel-inline-follow-btn"
                onClick={() => onFollowChannel(video.channelId)}
              >
                + {t('web.followChannel')}
              </button>
            )}
          </div>

          <p className="channel-video-sub">{metaText}</p>
        </div>
      </div>
    </article>
  );
}
