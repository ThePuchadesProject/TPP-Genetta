import type { LocalMediaItem } from '../../shared/types.js';
import { formatBytes } from '../media/playerUtils';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type LocalPlayerQueueDrawerProps = {
  t: TranslateFn;
  gamepadConnected: boolean;
  searchQuery: string;
  filteredQueue: LocalMediaItem[];
  activeId: string | null;
  onClose: () => void;
  onOpenFiles: () => void;
  onOpenFolder: () => void;
  onChangeSearchQuery: (value: string) => void;
  onSelectItem: (id: string) => void;
  onRemoveItem: (id: string) => void;
};

export default function LocalPlayerQueueDrawer({
  t,
  gamepadConnected,
  searchQuery,
  filteredQueue,
  activeId,
  onClose,
  onOpenFiles,
  onOpenFolder,
  onChangeSearchQuery,
  onSelectItem,
  onRemoveItem,
}: LocalPlayerQueueDrawerProps) {
  return (
    <aside className="livetv-drawer" aria-label={t('local.queue')}>
      <div className="livetv-menu-header">
        <strong>{t('local.queue')}</strong>
        <div className="row-inline">
          {gamepadConnected && (
            <span className="gamepad-hint-pill" title={t('controls.l1r1SwitchHint')}>
              L1 / R1
            </span>
          )}
          <button
            type="button"
            className="icon-btn"
            title={t('common.close')}
            aria-label={t('common.close')}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
      </div>

      <div className="livetv-filters">
        <div className="row-inline">
          <button
            type="button"
            className="primary"
            style={{ flex: 1 }}
            onClick={onOpenFiles}
          >
            + {t('local.openFiles')}
          </button>
          <button type="button" onClick={onOpenFolder}>
            + {t('local.openFolder')}
          </button>
        </div>
        <input
          type="search"
          className="livetv-search"
          value={searchQuery}
          onChange={(e) => onChangeSearchQuery(e.target.value)}
          placeholder={t('m3u.searchPlaceholder')}
          aria-label={t('m3u.searchPlaceholder')}
        />
        <span className="field-hint">
          {t('local.itemsCount', { count: filteredQueue.length })}
        </span>
      </div>

      <div className="livetv-channel-list">
        {filteredQueue.length === 0 ? (
          <p className="field-hint" style={{ padding: '12px' }}>
            {t('local.noFiles')}
          </p>
        ) : (
          filteredQueue.map((item) => {
            const isActive = item.id === activeId;
            return (
              <div
                key={item.id}
                className={`livetv-channel-row ${isActive ? 'active' : ''}`}
              >
                <button
                  type="button"
                  className="livetv-channel-btn"
                  title={item.name}
                  onClick={() => onSelectItem(item.id)}
                >
                  <span className="livetv-monogram" aria-hidden="true">
                    {item.kind === 'audio' ? '♪' : item.ext.slice(0, 3)}
                  </span>
                  <span className="livetv-channel-text">
                    <span className="livetv-channel-name">{item.name}</span>
                    <span className="livetv-channel-group">
                      {item.ext} · {formatBytes(item.sizeBytes)}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title={t('common.delete')}
                  aria-label={t('common.delete')}
                  onClick={() => onRemoveItem(item.id)}
                >
                  ✕
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
