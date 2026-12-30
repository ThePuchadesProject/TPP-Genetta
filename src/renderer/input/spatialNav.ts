export type NavDirection = 'up' | 'down' | 'left' | 'right';

function getScope(): ParentNode {
  const backdrops = document.querySelectorAll('.modal-backdrop');
  if (backdrops.length > 0) {
    const top = backdrops[backdrops.length - 1];
    const panel = top.querySelector('.modal-panel');
    if (panel) return panel;
    return top;
  }
  const tourCard = document.querySelector('.tour-card');
  if (tourCard) return tourCard;
  const liveTvMenu = document.querySelector('.livetv-drawer, .livetv-panel');
  if (liveTvMenu) return liveTvMenu;
  const sidePanel = document.querySelector('.media-panel');
  if (sidePanel) return sidePanel;
  const webBarFocused = document.querySelector('.web-bar.gamepad-focused');
  if (webBarFocused) return webBarFocused;
  return document.body;
}

export function focusFirstInScope(): boolean {
  const items = getFocusableElements();
  if (items.length === 0) return false;
  items[0].focus();
  items[0].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return true;
}

export function getFocusableElements(): HTMLElement[] {
  const scope = getScope();
  const candidates = scope.querySelectorAll<HTMLElement>(
    'button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]',
  );
  return Array.from(candidates).filter((el) => {
    if (el.tabIndex < 0) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

export function moveSpatialFocus(direction: NavDirection): boolean {
  const items = getFocusableElements();
  if (items.length === 0) return false;

  const active = document.activeElement as HTMLElement | null;
  if (!active || !items.includes(active)) {
    items[0].focus();
    items[0].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
  }

  if (
    active instanceof HTMLInputElement &&
    active.type === 'range' &&
    (direction === 'left' || direction === 'right')
  ) {
    const min = Number(active.min === '' ? 0 : active.min);
    const max = Number(active.max === '' ? 100 : active.max);
    const rawStep = Number(active.step === '' || active.step === 'any' ? 1 : active.step);
    const step = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : 1;
    const cur = Number(active.value);
    const range = Math.max(step, max - min);
    const delta = range / step > 40 ? Math.max(step, Math.round(range / 20)) : step;
    const next = Math.max(min, Math.min(max, cur + (direction === 'right' ? delta : -delta)));
    const decimals = (String(step).split('.')[1] ?? '').length;
    const formatted = String(Number(next.toFixed(decimals)));
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) {
      setter.call(active, formatted);
    } else {
      active.value = formatted;
    }
    active.dispatchEvent(new Event('input', { bubbles: true }));
    active.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  const fromRect = active.getBoundingClientRect();
  const fx = fromRect.left + fromRect.width / 2;
  const fy = fromRect.top + fromRect.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const el of items) {
    if (el === active) continue;
    const rect = el.getBoundingClientRect();
    const tx = rect.left + rect.width / 2;
    const ty = rect.top + rect.height / 2;
    const dx = tx - fx;
    const dy = ty - fy;

    let primary = 0;
    let secondary = 0;

    if (direction === 'right') {
      if (dx <= 6) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (direction === 'left') {
      if (dx >= -6) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (direction === 'down') {
      if (dy <= 6) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else {
      if (dy >= -6) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    const score = primary + secondary * 2.2;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  if (best) {
    best.focus();
    best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
  }
  return false;
}

export function activateFocused(): void {
  const active = document.activeElement as HTMLElement | null;
  if (!active || active === document.body) {
    const items = getFocusableElements();
    if (items.length > 0) items[0].focus();
    return;
  }

  if (active instanceof HTMLInputElement) {
    if (active.type === 'checkbox' || active.type === 'radio') {
      active.click();
      return;
    }
    active.focus();
    return;
  }

  if (active instanceof HTMLSelectElement) {
    active.focus();
    if (typeof active.showPicker === 'function') {
      try {
        active.showPicker();
      } catch {
        active.click();
      }
    }
    return;
  }

  active.click();
}
