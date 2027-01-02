import type { FormEvent } from 'react';
import type { ServiceCategory } from '../../shared/types.js';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type HomeEditShortcutModalProps = {
  t: TranslateFn;
  isCustom: boolean;
  editName: string;
  editUrl: string;
  editCategory: ServiceCategory;
  editFavorite: boolean;
  editError: string | null;
  onChangeName: (value: string) => void;
  onChangeUrl: (value: string) => void;
  onChangeCategory: (category: ServiceCategory) => void;
  onChangeFavorite: (checked: boolean) => void;
  onSubmit: (e: FormEvent) => void;
  onClose: () => void;
};

export default function HomeEditShortcutModal({
  t,
  isCustom,
  editName,
  editUrl,
  editCategory,
  editFavorite,
  editError,
  onChangeName,
  onChangeUrl,
  onChangeCategory,
  onChangeFavorite,
  onSubmit,
  onClose,
}: HomeEditShortcutModalProps) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('home.editShortcut')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="modal-panel narrow" onSubmit={onSubmit}>
        <div className="modal-header">
          <h2>{t('home.editShortcut')}</h2>
          <button type="button" onClick={onClose}>
            {t('common.cancel')}
          </button>
        </div>

        <div className="field">
          <label htmlFor="edit-shortcut-name">{t('onboarding.nameLabel')}</label>
          <input
            id="edit-shortcut-name"
            type="text"
            value={editName}
            onChange={(e) => onChangeName(e.target.value)}
          />
        </div>

        {isCustom && (
          <div className="field">
            <label htmlFor="edit-shortcut-url">URL</label>
            <input
              id="edit-shortcut-url"
              type="url"
              value={editUrl}
              onChange={(e) => onChangeUrl(e.target.value)}
            />
          </div>
        )}

        <div className="field">
          <label htmlFor="edit-shortcut-cat">{t('home.shortcutCategory')}</label>
          <select
            id="edit-shortcut-cat"
            aria-label={t('home.shortcutCategory')}
            value={editCategory}
            onChange={(e) => onChangeCategory(e.target.value as ServiceCategory)}
          >
            <option value="movies">{t('category.movies')}</option>
            <option value="live">{t('category.live')}</option>
            <option value="sports">{t('category.sports')}</option>
            <option value="anime">{t('category.anime')}</option>
            <option value="music">{t('category.music')}</option>
            <option value="selfhosted">{t('category.selfhosted')}</option>
            <option value="custom">{t('category.custom')}</option>
          </select>
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={editFavorite}
            onChange={(e) => onChangeFavorite(e.target.checked)}
          />
          <span>{t('home.favoriteToggle')}</span>
        </label>

        {editError && <p className="field-error">{editError}</p>}

        <div className="modal-footer">
          <button type="button" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="primary">
            {t('common.save')}
          </button>
        </div>
      </form>
    </div>
  );
}
