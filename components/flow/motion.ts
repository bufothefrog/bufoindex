'use client';

import { useState } from 'react';

/** True when the visitor allows motion and the browser can say so; false on the server and in tests. */
export function prefersMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
}

/** A duration custom property of the root ("4s", "2000ms") in milliseconds, or the fallback. */
export function motionMs(name: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  const raw = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const match = /^(\d*\.?\d+)(ms|s)$/.exec(raw);
  if (!match) return fallback;
  const amount = Number(match[1]);
  return match[2] === 's' ? amount * 1000 : amount;
}

// A panel that opens before the visitor has pressed anything (a saved Show math
// coming back on load) appears at once; only a panel they open slides in.
let interacted = false;
const markInteracted = () => {
  interacted = true;
};
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', markInteracted, { capture: true, once: true });
  window.addEventListener('keydown', markInteracted, { capture: true, once: true });
}

/** True once the visitor has pressed a key or a pointer on the page. */
export function hasInteracted(): boolean {
  return interacted;
}

/**
 * The `panel-open` class for a panel shown while `open`, from the moment the
 * visitor opens it; '' when it was open from the start or opened before any
 * press (so a page does not animate as it loads).
 */
export function usePanelOpen(open: boolean): string {
  const [seen, setSeen] = useState(open);
  const [className, setClassName] = useState('');
  if (seen !== open) {
    setSeen(open);
    setClassName(open && interacted ? 'panel-open' : '');
  }
  return className;
}
