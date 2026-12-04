import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export interface PillNavItem {
  id: string;
  content: ReactNode;
}

interface Props {
  items: PillNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  orientation?: 'horizontal' | 'vertical' | 'sidebar';
  ariaLabel: string;
  className?: string;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Sliding pill navigation: one glass pill glides to the active item, and previews
 * the hovered/focused item, springing back to the active one on leave.
 */
export function PillNav({ items, activeId, onSelect, orientation = 'horizontal', ariaLabel, className = '' }: Props) {
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [instant, setInstant] = useState(true);

  const targetId = previewId ?? activeId;

  const measure = useCallback(() => {
    const el = itemRefs.current.get(targetId);
    if (!el) {
      setBox(null);
      return;
    }
    const next = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    setBox((prev) =>
      prev && prev.x === next.x && prev.y === next.y && prev.w === next.w && prev.h === next.h ? prev : next,
    );
  }, [targetId]);

  // Re-measure after every render (labels change with language) and when the target moves
  useLayoutEffect(() => {
    measure();
  });

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    itemRefs.current.forEach((el) => ro.observe(el));
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [measure, items.length]);

  // First paint: place the pill without animating from 0,0
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => setInstant(false));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <nav
      ref={navRef}
      aria-label={ariaLabel}
      className={`pill-nav pill-nav--${orientation} ${className}`}
      onPointerLeave={() => setPreviewId(null)}
    >
      <span
        className="pill-indicator"
        aria-hidden="true"
        data-ready={box !== null}
        data-instant={instant}
        data-preview={previewId !== null && previewId !== activeId}
        style={
          box
            ? { transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }
            : undefined
        }
      />
      {items.map((item) => (
        <button
          key={item.id}
          ref={(el) => {
            if (el) itemRefs.current.set(item.id, el);
            else itemRefs.current.delete(item.id);
          }}
          type="button"
          className="pill-item no-glass"
          data-under={targetId === item.id}
          aria-current={activeId === item.id ? 'page' : undefined}
          onClick={() => onSelect(item.id)}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') setPreviewId(item.id);
          }}
          onFocus={(e) => {
            if (e.currentTarget.matches(':focus-visible')) setPreviewId(item.id);
          }}
          onBlur={() => setPreviewId(null)}
        >
          {item.content}
        </button>
      ))}
    </nav>
  );
}
