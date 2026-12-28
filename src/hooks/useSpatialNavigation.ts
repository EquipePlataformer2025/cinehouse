import { useEffect } from 'react';

/**
 * Navegação espacial simplificada para Smart TVs (setas direcionais / D-Pad).
 * Ignora inputs, textareas e o player de vídeo (onde as setas controlam tempo e volume).
 */
export function useSpatialNavigation(enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
        return;
      }
      if (target.closest('[data-cine-player="true"]')) {
        return;
      }

      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        return;
      }

      const focusables = Array.from(
        document.querySelectorAll<HTMLElement>(
          'a[href]:not([tabindex="-1"]), button:not([disabled]):not([tabindex="-1"]), [data-tv-focus="true"]'
        )
      ).filter((el) => el.offsetParent !== null);

      const currentIndex = focusables.indexOf(target);
      if (currentIndex === -1 || focusables.length === 0) return;

      const currentRect = target.getBoundingClientRect();
      const cx = currentRect.left + currentRect.width / 2;
      const cy = currentRect.top + currentRect.height / 2;

      let bestEl: HTMLElement | null = null;
      let bestScore = Number.POSITIVE_INFINITY;

      for (const el of focusables) {
        if (el === target) continue;
        const rect = el.getBoundingClientRect();
        const ex = rect.left + rect.width / 2;
        const ey = rect.top + rect.height / 2;
        const dx = ex - cx;
        const dy = ey - cy;

        if (event.key === 'ArrowRight' && dx <= 10) continue;
        if (event.key === 'ArrowLeft' && dx >= -10) continue;
        if (event.key === 'ArrowDown' && dy <= 10) continue;
        if (event.key === 'ArrowUp' && dy >= -10) continue;

        const isHorizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
        const primary = isHorizontal ? Math.abs(dx) : Math.abs(dy);
        const secondary = isHorizontal ? Math.abs(dy) : Math.abs(dx);
        const score = primary + secondary * 2.4;

        if (score < bestScore) {
          bestScore = score;
          bestEl = el;
        }
      }

      if (bestEl) {
        event.preventDefault();
        bestEl.focus();
        bestEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);
}
