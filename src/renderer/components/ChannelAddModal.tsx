import { useEffect, useMemo, useRef, type FormEvent } from 'react';
import { STARTER_CHANNELS } from '../../shared/channelCatalog.js';
import type { YtFeedVideo, YtGroup } from '../../shared/types.js';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type ChannelAddModalProps = {
  t: TranslateFn;
  groups: YtGroup[];
  followedIds: Set<string>;
  addInput: string;
  selectedGroupIds: string[];
  addBusy: boolean;
  refreshing: boolean;
  addError: string;
  onChangeInput: (value: string) => void;
  onToggleGroupId: (groupId: string) => void;
  onSubmit: (e: FormEvent) => void;
  onAddStarter: (channelId: string, groupLabel: string) => void;
  onSaveVideoUrl: () => void;
  onPlayVideoUrl: (video: YtFeedVideo) => void;
  onOpenQr: () => void;
  onOpenGroups: () => void;
  onImport: () => void;
  onClose: () => void;
};

function isLikelyVideoUrl(raw: string): boolean {
  const lower = raw.trim().toLowerCase();
  return (
    lower.includes('youtube.com/watch') ||
    lower.includes('youtu.be/') ||
    lower.includes('youtube.com/shorts/')
  );
}

export default function ChannelAddModal({
  t,
  groups,
  followedIds,
  addInput,
  selectedGroupIds,
  addBusy,
  refreshing,
  addError,
  onChangeInput,
  onToggleGroupId,
  onSubmit,
  onAddStarter,
  onSaveVideoUrl,
  onPlayVideoUrl,
  onOpenQr,
  onOpenGroups,
  onImport,
  onClose,
}: ChannelAddModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, []);

  const videoUrlMode = isLikelyVideoUrl(addInput);

  const starterSuggestions = useMemo(
    () => STARTER_CHANNELS.filter((entry) => !followedIds.has(entry.channelId)).slice(0, 12),
    [followedIds],
  );

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('channels.addChannel')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel channels-add-modal">
        <div className="modal-header">
          <h2>{t('channels.addChannel')}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('common.close')}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <form
          id="channels-add-form"
          onSubmit={(e) => {
            if (videoUrlMode) {
              e.preventDefault();
              onSaveVideoUrl();
              return;
            }
            onSubmit(e);
          }}
          className="channels-add-form"
        >
          <p className="field-hint">{t('channels.addChannelHint')}</p>
          <div className="field">
            <label htmlFor="yt-channel-url">{t('channels.channelUrlLabel')}</label>
            <input
              id="yt-channel-url"
              ref={inputRef}
              type="text"
              value={addInput}
              placeholder="https://www.youtube.com/@handle"
              onChange={(e) => onChangeInput(e.target.value)}
            />
          </div>

          {!videoUrlMode && (
            <div className="field">
              <div className="slider-label">
                <label>{t('channels.groupsTitle')}</label>
                <button
                  type="button"
                  className="tab-item-main"
                  onClick={onOpenGroups}
                >
                  + {t('channels.manageGroups')}
                </button>
              </div>
              {groups.length === 0 ? (
                <p className="field-hint">{t('channels.noGroupsYet')}</p>
              ) : (
                <div className="channels-default-chips">
                  {groups.map((g) => {
                    const isSelected = selectedGroupIds.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        className={`channels-group-pill ${isSelected ? 'active' : ''}`}
                        onClick={() => onToggleGroupId(g.id)}
                      >
                        {isSelected ? '✓ ' : ''}
                        {g.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {videoUrlMode && (
            <div className="channels-video-url-actions">
              <button
                type="button"
                className="secondary"
                disabled={addBusy}
                onClick={onSubmit}
              >
                {t('channels.followVideoChannel')}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  const trimmedUrl = addInput.trim();
                  onClose();
                  onPlayVideoUrl({
                    videoId: '',
                    channelId: '',
                    channelTitle: 'YouTube',
                    title: 'YouTube',
                    publishedAt: Date.now(),
                    thumbnailUrl: '',
                    watchUrl: trimmedUrl,
                  });
                }}
              >
                {t('channels.playNow')}
              </button>
            </div>
          )}

          {addError && <p className="error-text">{addError}</p>}
        </form>

        {starterSuggestions.length > 0 && (
          <div className="channels-starters">
            <span className="field-hint">{t('channels.starterHeading')}</span>
            <div className="channels-default-chips">
              {starterSuggestions.map((entry) => {
                const groupLabel = t(`channels.group.${entry.groupId}`);
                return (
                  <button
                    key={entry.channelId}
                    type="button"
                    className="channels-starter-pill"
                    disabled={addBusy}
                    onClick={() => onAddStarter(entry.channelId, groupLabel)}
                  >
                    + {entry.title}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="channels-modal-divider" />

        <div className="channels-modal-import-row">
          <button
            type="button"
            className="secondary"
            disabled={addBusy || refreshing}
            onClick={onOpenQr}
          >
            {t('channels.qrButton')}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={addBusy || refreshing}
            onClick={onImport}
          >
            {t('channels.importCsv')}
          </button>
        </div>
        <p className="field-hint">{t('channels.takeoutHint')}</p>

        <div className="modal-footer">
          <button type="button" className="secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            form="channels-add-form"
            className="primary"
            disabled={addBusy || !addInput.trim()}
          >
            {addBusy
              ? t('common.loading')
              : videoUrlMode
                ? t('channels.saveWatchLater')
                : t('channels.addChannel')}
          </button>
        </div>
      </div>
    </div>
  );
}
