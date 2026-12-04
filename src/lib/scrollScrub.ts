import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * Scroll-scrubbed progress.
 *
 * Progress is a pure function of scroll position, never a timer. That is what
 * makes "time reversal" free: scroll down and --p climbs 0 -> 1, scroll up and
 * it falls 1 -> 0, so every animation driven by it plays backward in lockstep.
 *
 * A single passive scroll listener (rAF-throttled) serves every subscriber, and
 * progress is written straight to a CSS variable so React never re-renders on
 * scroll.
 */

type Tick = () => void;

const subscribers = new Set<Tick>();
let ticking = false;
let bound = false;

function flush() {
  ticking = false;
  subscribers.forEach((fn) => fn());
}

function onScroll() {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(flush);
  }
}

function subscribe(fn: Tick) {
  subscribers.add(fn);
  if (!bound) {
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    bound = true;
  }
  fn();
  return () => {
    subscribers.delete(fn);
    if (subscribers.size === 0 && bound) {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      bound = false;
    }
  };
}

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

/**
 * hero  - 0 at page top, 1 once the element has scrolled out
 * enter - 0 while the element is below the fold, 1 once it is comfortably in view
 * pin   - for a tall wrapper holding a sticky stage: 0 when the stage sticks, 1 when it releases
 */
export type ScrubMode = 'hero' | 'enter' | 'pin';

interface Options {
  /** Required for 'pin': the sticky child whose height is subtracted from the scroll distance. */
  stageRef?: RefObject<HTMLElement | null>;
  /** Distance from viewport top where the sticky stage sticks (px). */
  stickyTop?: number;
  /** Called every frame with progress and scroll direction (1 = down, -1 = up). */
  onProgress?: (progress: number, direction: 1 | -1) => void;
}

const HEADER_OFFSET = 64;

export function useScrollScrub<T extends HTMLElement>(mode: ScrubMode, options: Options = {}) {
  const ref = useRef<T>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    let lastY = window.scrollY;
    let direction: 1 | -1 = 1;

    const update = () => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const { stageRef, stickyTop = 96, onProgress } = optionsRef.current;
      let p = 0;

      if (mode === 'hero') {
        p = clamp((HEADER_OFFSET - rect.top) / Math.max(1, rect.height));
      } else if (mode === 'enter') {
        p = clamp((vh * 0.92 - rect.top) / (vh * 0.4));
      } else {
        const stageH = stageRef?.current?.offsetHeight ?? 0;
        p = clamp((stickyTop - rect.top) / Math.max(1, rect.height - stageH));
      }

      const y = window.scrollY;
      if (y !== lastY) {
        direction = y > lastY ? 1 : -1;
        lastY = y;
      }

      el.style.setProperty('--p', p.toFixed(4));
      onProgress?.(p, direction);
    };

    return subscribe(update);
  }, [mode]);

  return ref;
}
