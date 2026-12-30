import { useEffect, useRef, useState } from 'react';

interface PickerOption {
  value: string;
  label: string;
  fullTitle?: string;
}

interface PickerState {
  selectEl: HTMLSelectElement;
  title: string;
  selectedValue: string;
  options: PickerOption[];
  dockedRight: boolean;
}

interface GamepadSelectPickerProps {
  t: (key: string, params?: Record<string, string | number>) => string;
}

function getSelectTitle(el: HTMLSelectElement, fallback: string): string {
  const aria = el.getAttribute('aria-label')?.trim();
  if (aria) return aria;
  if (el.id) {
    const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    const text = label?.textContent?.trim();
    if (text) return text;
  }
  const wrappingLabel = el.closest('label');
  if (wrappingLabel) {
    const hint = wrappingLabel.querySelector('.field-hint')?.textContent?.trim();
    if (hint) return hint;
  }
  return fallback;
}

function normalizeFilterText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function GamepadSelectPicker({ t }: GamepadSelectPickerProps) {
  const [picker, setPicker] = useState<PickerState | null>(null);
  const [query, setQuery] = useState('');
  const pickerOpenRef = useRef(false);
  const selectedBtnRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const closeRef = useRef<() => void>(() => {});

  pickerOpenRef.current = Boolean(picker);

  const closePicker = () => {
    setQuery('');
    setPicker((curr) => {
      if (curr?.selectEl && document.contains(curr.selectEl)) {
        window.requestAnimationFrame(() => curr.selectEl.focus());
      }
      return null;
    });
  };
  closeRef.current = closePicker;

  useEffect(() => {
    const openSelect = (el: HTMLSelectElement) => {
      if (pickerOpenRef.current || !(el instanceof HTMLSelectElement) || el.disabled) {
        return;
      }
      const options: PickerOption[] = Array.from(el.options)
        .filter((opt) => !opt.disabled)
        .map((opt) => ({
          value: opt.value,
          label: opt.textContent?.trim() || opt.label || opt.value,
          fullTitle: opt.title?.trim() || undefined,
        }));
      if (options.length === 0) return;
      setQuery('');
      setPicker({
        selectEl: el,
        title: getSelectTitle(el, t('controls.selectOptionTitle')),
        selectedValue: el.value,
        options,
        dockedRight: Boolean(el.closest('.media-panel')),
      });
    };

    const onOpen = (e: Event) => {
      openSelect((e as CustomEvent<HTMLSelectElement>).detail);
    };
    const onClose = () => closeRef.current();

    const onMouseDownCapture = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const target = e.target;
      if (!(target instanceof HTMLSelectElement) || target.disabled) return;
      e.preventDefault();
      target.focus();
      openSelect(target);
    };

    const onKeyDownCapture = (e: KeyboardEvent) => {
      if (pickerOpenRef.current) return;
      const target = e.target;
      if (!(target instanceof HTMLSelectElement) || target.disabled) return;
      if (
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp'
      ) {
        e.preventDefault();
        e.stopPropagation();
        openSelect(target);
      }
    };

    window.addEventListener('genetta:open-select-picker', onOpen);
    window.addEventListener('genetta:close-select-picker', onClose);
    document.addEventListener('mousedown', onMouseDownCapture, true);
    document.addEventListener('keydown', onKeyDownCapture, true);
    return () => {
      window.removeEventListener('genetta:open-select-picker', onOpen);
      window.removeEventListener('genetta:close-select-picker', onClose);
      document.removeEventListener('mousedown', onMouseDownCapture, true);
      document.removeEventListener('keydown', onKeyDownCapture, true);
    };
  }, [t]);

  useEffect(() => {
    if (!picker) return;
    const raf = window.requestAnimationFrame(() => {
      if (selectedBtnRef.current) {
        selectedBtnRef.current.focus();
        selectedBtnRef.current.scrollIntoView({ block: 'center' });
      }
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (
          document.activeElement === searchRef.current &&
          searchRef.current?.value
        ) {
          setQuery('');
          return;
        }
        closeRef.current();
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const panel = panelRef.current;
        if (!panel) return;
        const buttons = Array.from(
          panel.querySelectorAll<HTMLButtonElement>('.select-picker-option'),
        );
        if (buttons.length === 0) return;
        e.preventDefault();
        e.stopPropagation();
        const active = document.activeElement as HTMLButtonElement | null;
        const idx = active ? buttons.indexOf(active) : -1;
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx =
          idx === -1
            ? delta === 1
              ? 0
              : buttons.length - 1
            : (idx + delta + buttons.length) % buttons.length;
        buttons[nextIdx].focus();
        buttons[nextIdx].scrollIntoView({ block: 'nearest' });
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [picker]);

  if (!picker) return null;

  const showFilter = picker.options.length > 10;
  const normQuery = normalizeFilterText(query.trim());
  const visibleOptions =
    showFilter && normQuery
      ? picker.options.filter((opt) =>
          normalizeFilterText(`${opt.label} ${opt.fullTitle ?? ''} ${opt.value}`).includes(
            normQuery,
          ),
        )
      : picker.options;

  const chooseOption = (value: string) => {
    const { selectEl } = picker;
    if (document.contains(selectEl)) {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        'value',
      )?.set;
      if (setter) {
        setter.call(selectEl, value);
      } else {
        selectEl.value = value;
      }
      selectEl.dispatchEvent(new Event('input', { bubbles: true }));
      selectEl.dispatchEvent(new Event('change', { bubbles: true }));
    }
    closePicker();
  };

  return (
    <div
      className={`modal-backdrop select-picker-backdrop ${picker.dockedRight ? 'docked-right' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={picker.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) closePicker();
      }}
    >
      <div ref={panelRef} className="modal-panel narrow select-picker-panel">
        <div className="modal-header">
          <h2>{picker.title}</h2>
          <button type="button" onClick={closePicker}>
            {t('common.close')}
          </button>
        </div>
        {showFilter && (
          <div className="search-field select-picker-search">
            <span className="search-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="7" />
                <line x1="20" y1="20" x2="16.2" y2="16.2" />
              </svg>
            </span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('controls.filterOptions')}
              aria-label={t('controls.filterOptions')}
            />
            {query && (
              <button
                type="button"
                className="search-clear"
                aria-label={t('common.close')}
                onClick={() => setQuery('')}
              >
                ✕
              </button>
            )}
          </div>
        )}
        <div className="select-picker-list">
          {visibleOptions.length === 0 ? (
            <p className="field-hint select-picker-empty">{t('m3u.noChannels')}</p>
          ) : (
            visibleOptions.map((opt) => {
              const isSelected = opt.value === picker.selectedValue;
              return (
                <button
                  key={`${opt.value}-${opt.label}`}
                  ref={isSelected ? selectedBtnRef : undefined}
                  type="button"
                  title={opt.fullTitle || opt.label}
                  className={`select-picker-option ${isSelected ? 'option-active' : ''}`}
                  onClick={() => chooseOption(opt.value)}
                >
                  <span className="select-picker-label">{opt.label}</span>
                  {isSelected && (
                    <span className="select-picker-check" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
