import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';

/**
 * HOVER PARADOX
 * Hovering does the opposite of what you expect:
 *  - PolarityWord: hover a problem and it turns into its resolution.
 *  - InverseTiltFrame: the card steps back from your cursor while its detail comes forward.
 *  - .paradox-group / .paradox-invert (index.css): the card you point at goes dark and sinks,
 *    while its neighbours recede.
 */

interface PolarityWordProps {
  from: string;
  to: string;
}

export function PolarityWord({ from, to }: PolarityWordProps) {
  const [flipped, setFlipped] = useState(false);
  const pointerType = useRef<string>('mouse');

  return (
    <button
      type="button"
      className="polarity no-glass"
      data-flipped={flipped}
      aria-pressed={flipped}
      aria-label={`${from} → ${to}`}
      onPointerDown={(e) => {
        pointerType.current = e.pointerType;
      }}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setFlipped(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setFlipped(false);
      }}
      onFocus={(e) => {
        // Keyboard focus flips it too; ignore the focus that a mouse/touch press causes.
        if (e.currentTarget.matches(':focus-visible')) setFlipped(true);
      }}
      onBlur={() => setFlipped(false)}
      onClick={() => {
        // Touch / pen / keyboard activation toggles; mouse is handled by hover.
        if (pointerType.current !== 'mouse') setFlipped((v) => !v);
      }}
    >
      <span className="pol-icon" aria-hidden="true">
        <X className="pol-x" strokeWidth={3} />
        <Check className="pol-check" strokeWidth={3} />
      </span>
      <span className="pol-text" aria-hidden="true">
        <span className="pol-a">{from}</span>
        <span className="pol-b">{to}</span>
      </span>
      <span className="pol-sweep" aria-hidden="true" />
    </button>
  );
}

interface InverseTiltFrameProps {
  children: ReactNode;
  className?: string;
}

export function InverseTiltFrame({ children, className = '' }: InverseTiltFrameProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const card = cardRef.current;
    if (!card) return;
    const r = card.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    card.style.setProperty('--tx', nx.toFixed(3));
    card.style.setProperty('--ty', ny.toFixed(3));
  };

  const handleEnter = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    cardRef.current?.setAttribute('data-hover', 'true');
  };

  const handleLeave = () => {
    const card = cardRef.current;
    if (!card) return;
    card.removeAttribute('data-hover');
    card.style.setProperty('--tx', '0');
    card.style.setProperty('--ty', '0');
  };

  return (
    <div
      className={`tilt-frame ${className}`}
      onPointerEnter={handleEnter}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      <div ref={cardRef} className="tilt-card">
        {children}
      </div>
    </div>
  );
}
