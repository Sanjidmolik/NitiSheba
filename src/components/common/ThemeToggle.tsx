import { useRef, useState } from 'react';
import { switchThemeWithPortal, useTheme, type Theme } from '../../lib/theme';
import type { Language } from '../../types';

interface Props {
  lang: Language;
}

/**
 * Day / night switch. The sun rolls across the track and turns into a paper moon;
 * once it lands, the new theme opens as a portal (expanding circle) from the knob.
 */
export function ThemeToggle({ lang }: Props) {
  const theme = useTheme();
  const [pending, setPending] = useState<Theme | null>(null);
  const knobRef = useRef<HTMLSpanElement>(null);
  const busy = useRef(false);

  const shown: Theme = pending ?? theme;
  const dark = shown === 'dark';

  const handleClick = async () => {
    if (busy.current) return;
    busy.current = true;
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    setPending(next); // the sun starts rolling now
    if (!reduce) await new Promise((r) => window.setTimeout(r, 650));

    const rect = knobRef.current?.getBoundingClientRect();
    const origin = rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : { x: window.innerWidth - 40, y: 32 };

    await switchThemeWithPortal(next, origin);
    setPending(null);
    busy.current = false;
  };

  const label =
    lang === 'bn'
      ? dark
        ? 'দিনের মোডে যান'
        : 'রাতের মোডে যান'
      : dark
        ? 'Switch to light mode'
        : 'Switch to dark mode';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={label}
      title={label}
      onClick={handleClick}
      className="daynight no-glass no-ripple"
    >
      <span ref={knobRef} className="daynight__knob" aria-hidden="true">
        <span className="daynight__sun" />
        <span className="daynight__moon" />
      </span>
    </button>
  );
}
