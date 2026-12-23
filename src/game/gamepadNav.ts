import type { GamepadSample } from './gamepad';

export type NavDir = 'up' | 'down' | 'left' | 'right';

const FOCUSABLE_SELECTOR = [
  'button:not([disabled]):not([aria-hidden="true"])',
  'a[href]',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[role="button"]:not([aria-disabled="true"])',
  '[data-gp-focus="1"]',
].join(',');

let currentFocusedEl: HTMLElement | null = null;

export function clearGamepadFocus(): void {
  if (currentFocusedEl) {
    currentFocusedEl.removeAttribute('data-gp-focus-ring');
    currentFocusedEl = null;
  }
}

export function setGamepadFocus(el: HTMLElement | null, scroll = true): void {
  if (currentFocusedEl && currentFocusedEl !== el) {
    currentFocusedEl.removeAttribute('data-gp-focus-ring');
  }
  currentFocusedEl = el;
  if (!el) return;
  el.setAttribute('data-gp-focus-ring', '1');
  if (scroll && el.dataset.node !== '1') {
    try {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    } catch {
      el.scrollIntoView();
    }
  }
}

export function getGamepadFocus(): HTMLElement | null {
  if (currentFocusedEl && !document.body.contains(currentFocusedEl)) {
    currentFocusedEl = null;
  }
  return currentFocusedEl;
}

function isVisible(el: HTMLElement): boolean {
  if (el.offsetParent === null) {
    const style = window.getComputedStyle(el);
    if (style.position !== 'fixed') return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 4 && rect.height > 4;
}

export function getFocusables(root: ParentNode): HTMLElement[] {
  const scope = (root instanceof Element && root.querySelector('[data-gp-window="1"]')) || root;
  const list = Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return list.filter((el) => isVisible(el) && !el.closest('[data-gp-ignore="1"]'));
}

export function ensureGamepadFocus(root: ParentNode | null): HTMLElement | null {
  if (!root) {
    clearGamepadFocus();
    return null;
  }
  const items = getFocusables(root);
  if (items.length === 0) {
    clearGamepadFocus();
    return null;
  }
  const cur = getGamepadFocus();
  if (cur && items.includes(cur)) return cur;

  const preferred = items.find((el) => el.dataset.gpAutofocus === '1') ?? items[0];
  setGamepadFocus(preferred, false);
  return preferred;
}

export function moveSpatialFocus(root: ParentNode | null, dir: NavDir): HTMLElement | null {
  if (!root) return null;
  const items = getFocusables(root);
  if (items.length === 0) return null;

  const cur = getGamepadFocus();
  if (!cur || !items.includes(cur)) {
    const first = items.find((el) => el.dataset.gpAutofocus === '1') ?? items[0];
    setGamepadFocus(first);
    return first;
  }

  const cr = cur.getBoundingClientRect();
  const cx = cr.left + cr.width / 2;
  const cy = cr.top + cr.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const el of items) {
    if (el === cur) continue;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const dx = x - cx;
    const dy = y - cy;

    let primary = 0;
    let secondary = 0;
    if (dir === 'up') {
      if (dy >= -4) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    } else if (dir === 'down') {
      if (dy <= 4) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else if (dir === 'left') {
      if (dx >= -4) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (dir === 'right') {
      if (dx <= 4) continue;
      primary = dx;
      secondary = Math.abs(dy);
    }

    // Strongly favor aligned candidates in the requested direction
    const score = primary + secondary * 2.15;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  if (best) {
    setGamepadFocus(best);
    return best;
  }

  // Soft wrap if nothing sits in that direction
  const idx = items.indexOf(cur);
  if (dir === 'down' || dir === 'right') {
    const next = items[(idx + 1) % items.length];
    setGamepadFocus(next);
    return next;
  }
  const prev = items[(idx - 1 + items.length) % items.length];
  setGamepadFocus(prev);
  return prev;
}

export function activateGamepadFocus(): boolean {
  const el = getGamepadFocus();
  if (!el) return false;
  if (el instanceof HTMLInputElement && el.type === 'range') {
    return false;
  }
  el.click();
  if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
    return true;
  }
  return true;
}

export function adjustFocusedRange(dir: -1 | 1): boolean {
  const el = getGamepadFocus();
  if (!(el instanceof HTMLInputElement) || el.type !== 'range') return false;
  const min = Number(el.min || 0);
  const max = Number(el.max || 100);
  const step = Number(el.step || Math.max(0.01, (max - min) / 20));
  const cur = Number(el.value || 0);
  const next = Math.max(min, Math.min(max, Number((cur + dir * step).toFixed(4))));
  if (next === cur) return true;

  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (setter) setter.call(el, String(next));
  else el.value = String(next);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

/** Smoothly converts held D-Pad / Left Stick directions into repeatable menu navigation ticks. */
export class DirectionalRepeater {
  private heldDir: NavDir | null = null;
  private timer = 0;

  public reset(): void {
    this.heldDir = null;
    this.timer = 0;
  }

  public step(gp: GamepadSample, dt: number): NavDir | null {
    // Immediate edge-triggered D-Pad takes highest priority
    if (gp.dpadUpPressed) {
      this.heldDir = 'up';
      this.timer = 0.25;
      return 'up';
    }
    if (gp.dpadDownPressed) {
      this.heldDir = 'down';
      this.timer = 0.25;
      return 'down';
    }
    if (gp.dpadLeftPressed) {
      this.heldDir = 'left';
      this.timer = 0.25;
      return 'left';
    }
    if (gp.dpadRightPressed) {
      this.heldDir = 'right';
      this.timer = 0.25;
      return 'right';
    }

    let dir: NavDir | null = null;
    if (gp.dpadUpHeld) dir = 'up';
    else if (gp.dpadDownHeld) dir = 'down';
    else if (gp.dpadLeftHeld) dir = 'left';
    else if (gp.dpadRightHeld) dir = 'right';
    else {
      // Hysteresis prevents double-ticking right around the stick threshold
      const engage = this.heldDir ? 0.34 : 0.5;
      if (gp.lMag > engage) {
        dir = Math.abs(gp.lx) > Math.abs(gp.ly)
          ? gp.lx > 0 ? 'right' : 'left'
          : gp.ly > 0 ? 'down' : 'up';
      }
    }

    if (!dir) {
      this.heldDir = null;
      this.timer = 0;
      return null;
    }

    if (dir !== this.heldDir) {
      this.heldDir = dir;
      this.timer = 0.25;
      return dir;
    }

    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.095;
      return dir;
    }
    return null;
  }
}
