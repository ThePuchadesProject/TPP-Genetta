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
  return document.body;
}

export function getFocusableElements(): HTMLElement[] {
  const scope = getScope();
  const candidates = scope.querySelectorAll<HTMLElement>(
    'button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]',
  );
  return Array.from(candidates).filter((el) => {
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
