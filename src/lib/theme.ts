import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'nitisheba-theme';
const EVENT = 'nitisheba:themechange';

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* storage unavailable: theme still applies for this session */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, () => 'light' as Theme);
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * PORTAL OPEN: the new theme expands as a circle from (x, y).
 * Uses the View Transitions API: the browser snapshots old + new theme and we
 * animate a growing circular clip on the new one. A glowing rim rides the edge.
 */
export async function switchThemeWithPortal(next: Theme, origin: { x: number; y: number }) {
  const { x, y } = origin;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> };
  };

  if (prefersReducedMotion()) {
    applyTheme(next);
    return;
  }

  if (!doc.startViewTransition) {
    // Fallback: simple cross-fade
    const root = document.documentElement;
    root.classList.add('theme-fade');
    applyTheme(next);
    window.setTimeout(() => root.classList.remove('theme-fade'), 600);
    return;
  }

  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const duration = 1000;
  const easing = 'cubic-bezier(0.65, 0, 0.2, 1)';

  // Created inside the transition callback so it is part of the NEW snapshot only;
  // half of its stroke sits just inside the expanding circle, reading as a glowing rim.
  const ring = document.createElement('div');
  ring.className = 'portal-ring';
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.width = '0px';
  ring.style.height = '0px';
  ring.style.setProperty('--ring', next === 'dark' ? '#9db8ff' : '#ffcf5a');

  const transition = doc.startViewTransition(() => {
    document.body.appendChild(ring);
    applyTheme(next);
  });

  try {
    await transition.ready;
    document.documentElement.animate(
      {
        clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
      },
      { duration, easing, pseudoElement: '::view-transition-new(root)' },
    );
    ring.animate(
      [
        { width: '0px', height: '0px', opacity: 1 },
        { width: `${radius * 2}px`, height: `${radius * 2}px`, opacity: 0.9, offset: 0.85 },
        { width: `${radius * 2}px`, height: `${radius * 2}px`, opacity: 0 },
      ],
      { duration, easing, fill: 'forwards' },
    );
    await transition.finished;
  } catch {
    /* transition skipped (e.g. tab hidden): theme is already applied */
  } finally {
    ring.remove();
  }
}
