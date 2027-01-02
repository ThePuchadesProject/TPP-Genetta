import type { FormEvent, RefObject } from 'react';
import type { M3uChannel, M3uPlaylist, M3uStatePayload } from '../../shared/types.js';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type LiveTvChannelDrawerProps = {
  t: TranslateFn;
  drawerRef: RefObject<HTMLElement | null>;
  gamepadConnected: boolean;
  m3uState: M3uStatePayload;
  activePlaylist: M3uPlaylist | null;
  managePlaylistsOpen: boolean;
  editingPlaylist: boolean;
  addUrlOpen: boolean;
  busy: boolean;
  nameInput: string;
  urlInput: string;
  editNameInput: string;
  editUrlInput: string;
  statusError: string | null;
  searchQuery: string;
  filterMode: 'all' | 'favorites';
  groupFilter: string;
  availableGroups: string[];
  filteredChannels: M3uChannel[];
  visibleChannels: M3uChannel[];
  visibleLimit: number;
  selectedChannel: M3uChannel | null;
  favoriteSet: Set<string>;
  getMonogram: (name: string) => string;
  onClose: () => void;
  onToggleManagePlaylists: () => void;
  onSelectPlaylist: (playlistId: string) => void;
  onImportFile: () => void;
  onToggleAddUrl: () => void;
  onToggleEditPlaylist: () => void;
  onRefreshPlaylist: () => void;
  onRemovePlaylist: () => void;
  onChangeEditName: (value: string) => void;
  onChangeEditUrl: (value: string) => void;
  onSavePlaylistEdit: (e: FormEvent) => void;
  onCancelEditPlaylist: () => void;
  onChangeNameInput: (value: string) => void;
  onChangeUrlInput: (value: string) => void;
  onImportUrl: (e: FormEvent) => void;
  onChangeSearchQuery: (value: string) => void;
  onChangeFilterMode: (mode: 'all' | 'favorites') => void;
  onChangeGroupFilter: (group: string) => void;
  onSelectChannel: (channel: M3uChannel) => void;
  onToggleFavorite: (url: string) => void;
  onLoadMore: () => void;
};

export default function LiveTvChannelDrawer({
  t,
  drawerRef,
  gamepadConnected,
  m3uState,
  activePlaylist,
  managePlaylistsOpen,
  editingPlaylist,
  addUrlOpen,
  busy,
  nameInput,
  urlInput,
  editNameInput,
  editUrlInput,
  statusError,
  searchQuery,
  filterMode,
  groupFilter,
  availableGroups,
  filteredChannels,
  visibleChannels,
  visibleLimit,
  selectedChannel,
  favoriteSet,
  getMonogram,
  onClose,
  onToggleManagePlaylists,
  onSelectPlaylist,
  onImportFile,
  onToggleAddUrl,
  onToggleEditPlaylist,
  onRefreshPlaylist,
  onRemovePlaylist,
  onChangeEditName,
  onChangeEditUrl,
  onSavePlaylistEdit,
  onCancelEditPlaylist,
  onChangeNameInput,
  onChangeUrlInput,
  onImportUrl,
  onChangeSearchQuery,
  onChangeFilterMode,
  onChangeGroupFilter,
  onSelectChannel,
  onToggleFavorite,
  onLoadMore,
}: LiveTvChannelDrawerProps) {
  return (
    <aside
      ref={drawerRef}
      className="livetv-drawer"
      aria-label={t('m3u.toggleSidebar')}
    >
      <div className="livetv-menu-header">
        <strong>{t('m3u.toggleSidebar')}</strong>
        <div className="row-inline">
          {gamepadConnected && (
            <span
              className="gamepad-hint-pill"
              title={t('controls.l1r1SwitchHint')}
            >
              L1 / R1
            </span>
          )}
          <button
            type="button"
            className={`web-nav-btn ${managePlaylistsOpen ? 'option-active' : ''}`}
            onClick={onToggleManagePlaylists}
          >
            {t('m3u.managePlaylists', { count: m3uState.playlists.length })}
          </button>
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

      {managePlaylistsOpen && (
        <section className="livetv-manage-box">
          <select
            className="livetv-select"
            aria-label={t('m3u.title')}
            value={activePlaylist?.id ?? ''}
            onChange={(e) => onSelectPlaylist(e.target.value)}
          >
            {m3uState.playlists.map((pl) => (
              <option key={pl.id} value={pl.id}>
                {pl.name} ({pl.channels.length})
              </option>
            ))}
          </select>

          <div className="row-inline">
            <button
              type="button"
              className="web-nav-btn"
              disabled={busy}
              onClick={onImportFile}
            >
              + {t('m3u.importFile')}
            </button>
            <button
              type="button"
              className={`web-nav-btn ${addUrlOpen ? 'option-active' : ''}`}
              onClick={onToggleAddUrl}
            >
              + {t('m3u.importUrl')}
            </button>
            {activePlaylist && (
              <button
                type="button"
                className={`icon-btn ${editingPlaylist ? 'option-active' : ''}`}
                disabled={busy}
                title={t('m3u.editPlaylist')}
                aria-label={t('m3u.editPlaylist')}
                onClick={onToggleEditPlaylist}
              >
                ✎
              </button>
            )}
            {activePlaylist?.sourceType === 'url' && (
              <button
                type="button"
                className="icon-btn"
                disabled={busy}
                title={t('m3u.refresh')}
                aria-label={t('m3u.refresh')}
                onClick={onRefreshPlaylist}
              >
                ↻
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              disabled={busy}
              title={t('m3u.removePlaylist')}
              aria-label={t('m3u.removePlaylist')}
              onClick={onRemovePlaylist}
            >
              ✕
            </button>
          </div>

          {editingPlaylist && activePlaylist && (
            <form className="livetv-drawer-add-form" onSubmit={onSavePlaylistEdit}>
              <input
                type="text"
                value={editNameInput}
                onChange={(e) => onChangeEditName(e.target.value)}
                placeholder={t('m3u.playlistNamePlaceholder')}
                aria-label={t('m3u.playlistNamePlaceholder')}
              />
              {activePlaylist.sourceType === 'url' && (
                <input
                  type="url"
                  value={editUrlInput}
                  onChange={(e) => onChangeEditUrl(e.target.value)}
                  placeholder={t('m3u.playlistUrlPlaceholder')}
                  aria-label={t('m3u.playlistUrlPlaceholder')}
                />
              )}
              <div className="row-inline">
                <button
                  type="submit"
                  className="primary"
                  disabled={
                    busy ||
                    !editNameInput.trim() ||
                    (activePlaylist.sourceType === 'url' && !editUrlInput.trim())
                  }
                >
                  {t('common.save')}
                </button>
                <button type="button" disabled={busy} onClick={onCancelEditPlaylist}>
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          )}

          {addUrlOpen && (
            <form className="livetv-drawer-add-form" onSubmit={onImportUrl}>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => onChangeNameInput(e.target.value)}
                placeholder={t('m3u.playlistNamePlaceholder')}
                aria-label={t('m3u.playlistNamePlaceholder')}
              />
              <input
                type="url"
                value={urlInput}
                onChange={(e) => onChangeUrlInput(e.target.value)}
                placeholder={t('m3u.playlistUrlPlaceholder')}
                aria-label={t('m3u.playlistUrlPlaceholder')}
              />
              <button
                type="submit"
                className="primary"
                disabled={busy || !urlInput.trim()}
              >
                {t('m3u.addAction')}
              </button>
            </form>
          )}

          {statusError && <span className="field-error">{statusError}</span>}
          <p className="field-hint" style={{ fontSize: '0.76rem', margin: 0 }}>
            {t('m3u.legalNotice')}
          </p>
        </section>
      )}

      <div className="livetv-filters">
        <input
          type="search"
          className="livetv-search"
          value={searchQuery}
          onChange={(e) => onChangeSearchQuery(e.target.value)}
          placeholder={t('m3u.searchPlaceholder')}
          aria-label={t('m3u.searchPlaceholder')}
        />
        <div className="row-inline">
          <button
            type="button"
            className={filterMode === 'all' ? 'option-active' : ''}
            onClick={() => onChangeFilterMode('all')}
          >
            {t('m3u.filterAll')}
          </button>
          <button
            type="button"
            className={filterMode === 'favorites' ? 'option-active' : ''}
            onClick={() => onChangeFilterMode('favorites')}
          >
            ★ {t('m3u.filterFavorites')}
          </button>
        </div>
        {availableGroups.length > 0 && (
          <select
            className="livetv-select"
            value={groupFilter}
            aria-label={t('m3u.allGroups')}
            onChange={(e) => onChangeGroupFilter(e.target.value)}
          >
            <option value="__all__">{t('m3u.allGroups')}</option>
            {availableGroups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        )}
        <span className="field-hint">
          {t('m3u.channelCount', { count: filteredChannels.length })}
        </span>
      </div>

      <div className="livetv-channel-list">
        {visibleChannels.length === 0 ? (
          <p className="field-hint" style={{ padding: '12px' }}>
            {t('m3u.noChannels')}
          </p>
        ) : (
          visibleChannels.map((ch) => {
            const isActive = selectedChannel?.url === ch.url;
            const isFav = favoriteSet.has(ch.url);
            return (
              <div
                key={ch.id}
                className={`livetv-channel-row ${isActive ? 'active' : ''}`}
              >
                <button
                  type="button"
                  className="livetv-channel-btn"
                  title={ch.name}
                  onClick={() => onSelectChannel(ch)}
                >
                  <span className="livetv-monogram" aria-hidden="true">
                    {getMonogram(ch.name)}
                  </span>
                  <span className="livetv-channel-text">
                    <span className="livetv-channel-name">{ch.name}</span>
                    {ch.group && (
                      <span className="livetv-channel-group">{ch.group}</span>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  className={`icon-btn livetv-fav-btn ${isFav ? 'active' : ''}`}
                  title={t('m3u.favoriteToggle')}
                  aria-label={t('m3u.favoriteToggle')}
                  onClick={() => onToggleFavorite(ch.url)}
                >
                  {isFav ? '★' : '☆'}
                </button>
              </div>
            );
          })
        )}
        {filteredChannels.length > visibleLimit && (
          <button
            type="button"
            style={{ margin: '8px 12px' }}
            onClick={onLoadMore}
          >
            {t('m3u.loadMore', {
              count: filteredChannels.length - visibleLimit,
            })}
          </button>
        )}
      </div>
    </aside>
  );
}
