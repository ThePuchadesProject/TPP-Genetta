import { useState, type FormEvent } from 'react';
import type { YtChannel, YtGroup } from '../../shared/types.js';
import {
  getChannelAvatarColor,
  getChannelMonogram,
} from './ChannelVideoCard';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type ChannelGroupsModalProps = {
  t: TranslateFn;
  groups: YtGroup[];
  channels: YtChannel[];
  onCreateGroup: (name: string) => Promise<void>;
  onRenameGroup: (groupId: string, name: string) => Promise<void>;
  onDeleteGroup: (groupId: string) => Promise<void>;
  onSetGroupMembers: (groupId: string, channelIds: string[]) => Promise<void>;
  onClose: () => void;
};

export default function ChannelGroupsModal({
  t,
  groups,
  channels,
  onCreateGroup,
  onRenameGroup,
  onDeleteGroup,
  onSetGroupMembers,
  onClose,
}: ChannelGroupsModalProps) {
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>(groups[0]?.id ?? '');
  const [renameDraft, setRenameDraft] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

  const selectedGroup =
    groups.find((g) => g.id === selectedGroupId) ?? groups[0] ?? null;

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newGroupName.trim();
    if (!cleaned) return;
    await onCreateGroup(cleaned);
    setNewGroupName('');
  };

  const handleSaveRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!renamingId || !renameDraft.trim()) return;
    await onRenameGroup(renamingId, renameDraft.trim());
    setRenamingId(null);
  };

  const handleToggleMember = async (groupId: string, channelId: string) => {
    const currentMemberIds = channels
      .filter((ch) => ch.groupIds.includes(groupId))
      .map((ch) => ch.channelId);
    const exists = currentMemberIds.includes(channelId);
    const nextIds = exists
      ? currentMemberIds.filter((id) => id !== channelId)
      : [...currentMemberIds, channelId];
    await onSetGroupMembers(groupId, nextIds);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('channels.groupsTitle')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel channels-groups-modal">
        <div className="modal-header">
          <h2>{t('channels.groupsTitle')}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('common.close')}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <form className="channels-group-create-row" onSubmit={(e) => void handleCreate(e)}>
          <input
            type="text"
            maxLength={40}
            value={newGroupName}
            placeholder={t('channels.newGroupPlaceholder')}
            onChange={(e) => setNewGroupName(e.target.value)}
          />
          <button type="submit" className="primary" disabled={!newGroupName.trim()}>
            + {t('channels.createGroup')}
          </button>
        </form>

        {groups.length === 0 ? (
          <p className="field-hint">{t('channels.noGroupsYet')}</p>
        ) : (
          <div className="channels-groups-grid">
            <div className="channels-groups-sidebar">
              {groups.map((g) => {
                const count = channels.filter((ch) => ch.groupIds.includes(g.id)).length;
                const isSelected = selectedGroup?.id === g.id;
                const isRenaming = renamingId === g.id;

                return (
                  <div
                    key={g.id}
                    className={`channels-group-item ${isSelected ? 'active' : ''}`}
                  >
                    {isRenaming ? (
                      <form
                        className="channels-group-rename-form"
                        onSubmit={(e) => void handleSaveRename(e)}
                      >
                        <input
                          type="text"
                          maxLength={40}
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          autoFocus
                        />
                        <button type="submit" className="primary">
                          ✓
                        </button>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => setRenamingId(null)}
                        >
                          ✕
                        </button>
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="channels-group-select-btn"
                          onClick={() => setSelectedGroupId(g.id)}
                        >
                          <span>{g.name}</span>
                          <span className="channels-tab-count">{count}</span>
                        </button>
                        <div className="channels-group-item-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title={t('common.edit')}
                            aria-label={t('common.edit')}
                            onClick={() => {
                              setRenamingId(g.id);
                              setRenameDraft(g.name);
                            }}
                          >
                            ✎
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title={t('common.delete')}
                            aria-label={t('common.delete')}
                            onClick={() => void onDeleteGroup(g.id)}
                          >
                            ✕
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="channels-group-members">
              {selectedGroup && (
                <>
                  <h3 className="channels-section-heading">
                    {t('channels.groupMembersTitle', { name: selectedGroup.name })}
                  </h3>
                  {channels.length === 0 ? (
                    <p className="field-hint">{t('channels.emptyTitle')}</p>
                  ) : (
                    <div className="channels-member-list">
                      {channels.map((ch) => {
                        const checked = ch.groupIds.includes(selectedGroup.id);
                        const showImg = Boolean(ch.avatarUrl && !failedAvatars[ch.channelId]);
                        return (
                          <label key={ch.channelId} className="channels-member-row">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                void handleToggleMember(selectedGroup.id, ch.channelId)
                              }
                            />
                            <span
                              className="channel-video-avatar small"
                              style={{ backgroundColor: getChannelAvatarColor(ch.channelId) }}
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
                            <span className="channels-member-name">{ch.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        <div className="modal-footer">
          <button type="button" className="primary" onClick={onClose}>
            {t('common.done')}
          </button>
        </div>
      </div>
    </div>
  );
}
