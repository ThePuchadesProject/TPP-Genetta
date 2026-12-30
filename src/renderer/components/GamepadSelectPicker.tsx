import { useEffect, useRef, useState } from 'react';

interface PickerOption {
  value: string;
  label: string;
}

interface PickerState {
  selectEl: HTMLSelectElement;
  title: string;
  selectedValue: string;
  options: PickerOption[];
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

export function GamepadSelectPicker({ t }: GamepadSelectPickerProps) {
  const [picker, setPicker] = useState<PickerState | null>(null);
  const selectedBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<() => void>(() => {});

  const closePicker = () => {
    setPicker((curr) => {
      if (curr?.selectEl && document.contains(curr.selectEl)) {
        window.requestAnimationFrame(() => curr.selectEl.focus());
      }
      return null;
    });
  };
  closeRef.current = closePicker;

  useEffect(() => {
    const onOpen = (e: Event) => {
      const el = (e as CustomEvent<HTMLSelectElement>).detail;
      if (!(el instanceof HTMLSelectElement) || el.disabled) return;
      const options: PickerOption[] = Array.from(el.options)
        .filter((opt) => !opt.disabled)
        .map((opt) => ({
          value: opt.value,
          label: opt.textContent?.trim() || opt.label || opt.value,
        }));
      if (options.length === 0) return;
      setPicker({
        selectEl: el,
        title: getSelectTitle(el, t('controls.selectOptionTitle')),
        selectedValue: el.value,
        options,
      });
    };
    const onClose = () => closeRef.current();
    window.addEventListener('genetta:open-select-picker', onOpen);
    window.addEventListener('genetta:close-select-picker', onClose);
    return () => {
      window.removeEventListener('genetta:open-select-picker', onOpen);
      window.removeEventListener('genetta:close-select-picker', onClose);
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
        closeRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [picker]);

  if (!picker) return null;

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
      className="modal-backdrop select-picker-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={picker.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) closePicker();
      }}
    >
      <div className="modal-panel narrow select-picker-panel">
        <div className="modal-header">
          <h2>{picker.title}</h2>
          <button type="button" onClick={closePicker}>
            {t('common.close')}
          </button>
        </div>
        <div className="select-picker-list">
          {picker.options.map((opt) => {
            const isSelected = opt.value === picker.selectedValue;
            return (
              <button
                key={`${opt.value}-${opt.label}`}
                ref={isSelected ? selectedBtnRef : undefined}
                type="button"
                className={`select-picker-option ${isSelected ? 'option-active' : ''}`}
                onClick={() => chooseOption(opt.value)}
              >
                <span className="select-picker-label">{opt.label}</span>
                {isSelected && <span aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
