'use client';

import { useSyncExternalStore } from 'react';

const KEY = 'portfolio-reduce-motion';
const EVENT = 'portfolio-motion-change';
let fallback = false;

type MotionState = 'pending' | 'on' | 'paused' | 'system-paused';

function snapshot(): MotionState {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'system-paused';
  try {
    const saved = localStorage.getItem(KEY);
    return (saved === null ? fallback : saved === 'true') ? 'paused' : 'on';
  }
  catch { return fallback ? 'paused' : 'on'; }
}

function subscribe(notify: () => void) {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', notify);
  window.addEventListener('storage', notify);
  window.addEventListener(EVENT, notify);
  return () => {
    media.removeEventListener('change', notify);
    window.removeEventListener('storage', notify);
    window.removeEventListener(EVENT, notify);
  };
}

// Start still during server rendering/hydration; never flash an animation
// before the visitor's saved/device preference is known.
const serverSnapshot = (): MotionState => 'pending';

export function useMotionPreference() {
  const state = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return { reduced: state !== 'on', systemReduced: state === 'system-paused', ready: state !== 'pending' };
}

export function setReducedMotion(reduced: boolean) {
  fallback = reduced;
  try { localStorage.setItem(KEY, String(reduced)); } catch { /* Session preference still works. */ }
  // Apply CSS immediately; React subscribers stop the canvas and scroll effects.
  document.documentElement.dataset.motion = reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full';
  window.dispatchEvent(new Event(EVENT));
}
