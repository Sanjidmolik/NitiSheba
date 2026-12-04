import { useEffect } from 'react';

/**
 * Global effects, mounted once:
 *  - Spotlight: a flashlight that follows the cursor, plus a per-card highlight.
 *  - Ripple: material-style ripple on every <button> (opt out with .no-ripple).
 * Everything is skipped for reduced-motion users; spotlight only runs with a mouse.
 */
export function FxLayer() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;

    // ---------- Ripple ----------
    const spawnRipple = (btn: HTMLButtonElement, clientX: number, clientY: number) => {
      if (btn.disabled || btn.classList.contains('no-ripple')) return;
      if (getComputedStyle(btn).position === 'static') btn.style.position = 'relative';

      const rect = btn.getBoundingClientRect();
      const size = Math.hypot(Math.max(clientX - rect.left, rect.right - clientX), Math.max(clientY - rect.top, rect.bottom - clientY)) * 2;

      let layer = btn.querySelector<HTMLSpanElement>(':scope > .ripple-layer');
      if (!layer) {
        layer = document.createElement('span');
        layer.className = 'ripple-layer';
        layer.setAttribute('aria-hidden', 'true');
        btn.appendChild(layer);
      }
      const dot = document.createElement('span');
      dot.className = 'ripple';
      dot.style.width = dot.style.height = `${size}px`;
      dot.style.left = `${clientX - rect.left - size / 2}px`;
      dot.style.top = `${clientY - rect.top - size / 2}px`;
      layer.appendChild(dot);
      dot.addEventListener(
        'animationend',
        () => {
          dot.remove();
          if (layer && !layer.childElementCount) layer.remove();
        },
        { once: true },
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      const btn = (e.target as Element | null)?.closest('button');
      if (btn) spawnRipple(btn, e.clientX, e.clientY);
    };
    const onClick = (e: MouseEvent) => {
      // Keyboard activation (Enter/Space) has detail 0 and no pointer position
      if (e.detail !== 0) return;
      const btn = (e.target as Element | null)?.closest('button');
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      spawnRipple(btn, r.left + r.width / 2, r.top + r.height / 2);
    };
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('click', onClick);

    // ---------- Spotlight ----------
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    let raf = 0;
    let tx = window.innerWidth / 2;
    let ty = window.innerHeight / 2;
    let cx = tx;
    let cy = ty;
    let lastCard: HTMLElement | null = null;

    const loop = () => {
      cx += (tx - cx) * 0.18;
      cy += (ty - cy) * 0.18;
      root.style.setProperty('--mx', `${cx.toFixed(1)}px`);
      root.style.setProperty('--my', `${cy.toFixed(1)}px`);
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.5 ? requestAnimationFrame(loop) : 0;
    };

    const clearCard = () => {
      if (lastCard) {
        lastCard.style.removeProperty('--sx');
        lastCard.style.removeProperty('--sy');
        lastCard = null;
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX;
      ty = e.clientY;
      root.style.setProperty('--spot-on', '1');
      if (!raf) raf = requestAnimationFrame(loop);

      const card = (e.target as Element | null)?.closest<HTMLElement>('.rounded-xl');
      if (card !== lastCard) clearCard();
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--sx', `${e.clientX - r.left}px`);
        card.style.setProperty('--sy', `${e.clientY - r.top}px`);
        lastCard = card;
      }
    };
    const onLeaveWindow = () => {
      root.style.setProperty('--spot-on', '0');
      clearCard();
    };

    if (fine) {
      window.addEventListener('pointermove', onMove, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeaveWindow);
    }

    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('click', onClick);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeaveWindow);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <div className="spotlight-layer" aria-hidden="true" />;
}
