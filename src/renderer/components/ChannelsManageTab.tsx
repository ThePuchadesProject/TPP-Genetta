import { useState } from 'react';
import type { YtChannel, YtGroup } from '../../shared/types.js';
import {
  getChannelAvatarColor,
  getChannelMonogram,
} from './ChannelVideoCard';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type ChannelsManageTabProps = {
  t: TranslateFn;
  channels: YtChannel[];
  groups: YtGroup[];
  uniqueWatchedByChannel: Map<string, number>;
  refreshing: boolean;
  onOpenQr: () => void;
  onOpenGroups: () => void;
  onImport: () => void;
  onViewChannel: (channelId: string) => void;
  onRemoveChannel: (channelId: string) => void;
};

export default function ChannelsManageTab({
  t,
  channels,
  groups,
  uniqueWatchedByChannel,
  refreshing,
  onOpenQr,
  onOpenGroups,
  onImport,
  onViewChannel,
  onRemoveChannel,
}: ChannelsManageTabProps) {
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const groupNameById = new Map(groups.map((g) => [g.id, g.name]));

  return (
    <section className="channels-manage-wrap">
      <div className="channels-manage-header">
        <span className="channels-privacy-pill">{t('channels.localBadge')}</span>
        <div className="channels-manage-actions">
          <button
            type="button"
            className="secondary channels-chip-btn"
            onClick={onOpenGroups}
          >
            {t('channels.manageGroups')} ({groups.length})
          </button>
          <button
            type="button"
            className="secondary channels-chip-btn"
            onClick={onOpenQr}
          >
            {t('channels.qrButton')}
          </button>
          <button
            type="button"
            className="secondary channels-chip-btn"
            disabled={refreshing}
            onClick={onImport}
          >
            {t('channels.importCsv')}
          </button>
        </div>
      </div>

      <div className="channels-manage-list">
        {channels.map((ch) => {
          const uniqueCount = uniqueWatchedByChannel.get(ch.channelId) ?? 0;
          const groupNames = ch.groupIds
            .map((id) => groupNameById.get(id))
            .filter((name): name is string => Boolean(name));
          const showImg = Boolean(ch.avatarUrl && !failedAvatars[ch.channelId]);

          return (
            <div key={ch.channelId} className="channels-manage-row">
              <button
                type="button"
                className="channels-manage-info channels-manage-open"
                onClick={() => onViewChannel(ch.channelId)}
              >
                <span
                  className="channels-monogram"
                  style={{ backgroundColor: getChannelAvatarColor(ch.channelId) }}
                  aria-hidden="true"
                >
                  {showImg ? (
                    <img
                      src={ch.avatarUrl}
                      alt=""
                      onError={() =>
                        setFailedAvatars((prev) => ({
                          ...prev,
                          [ch.channelId]: true,
                        }))
                      }
                    />
                  ) : (
                    getChannelMonogram(ch.title)
                  )}
                </span>
                <span className="channels-manage-text">
                  <span className="channels-manage-name">{ch.title}</span>
                  <span className="field-hint">
                    {groupNames.length > 0 ? `${groupNames.join(', ')} · ` : ''}
                    {t('channels.watchedCount', { n: uniqueCount })}
                  </span>
                </span>
              </button>

              <div className="channels-manage-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={onOpenGroups}
                >
                  {t('channels.editGroup')}
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => onRemoveChannel(ch.channelId)}
                >
                  {t('channels.unfollow')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
