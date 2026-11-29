import { useEffect, type RefObject } from 'react';

const GLOW_TARGETS =
  '.release-keynote-ring, .release-keynote-halo, .release-keynote-headline';
/** Where the brightest part of the light sits within its conic gradient. */
const HIGHLIGHT_OFFSET_DEG = 295;
/** The resting angle, `initial-value` of `--keynote-glow-angle`. */
const RESTING_ANGLE_DEG = 110;

/**
 * Turns the light on the frame (and the headlines that catch it) towards the
 * pointer. Nothing runs while the pointer rests, and at most one update per
 * frame while it moves; the CSS transition does the gliding.
 */
export function usePointerGlow(
  frameRef: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  useEffect(() => {
    const frame = frameRef.current;
    if (!enabled || !frame) return;
    let angle = RESTING_ANGLE_DEG;
    let pending: PointerEvent | null = null;
    let request = 0;

    const apply = () => {
      request = 0;
      if (!pending) return;
      const box = frame.getBoundingClientRect();
      const dx = pending.clientX - (box.left + box.width / 2);
      const dy = pending.clientY - (box.top + box.height / 2);
      const target =
        (Math.atan2(dx, -dy) * 180) / Math.PI - HIGHLIGHT_OFFSET_DEG;
      angle = nearestTurn(angle, target);
      for (const element of frame.querySelectorAll<HTMLElement>(GLOW_TARGETS)) {
        element.style.setProperty('--keynote-glow-angle', `${angle}deg`);
      }
    };
    const handleMove = (event: PointerEvent) => {
      pending = event;
      request ||= requestAnimationFrame(apply);
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handleMove);
      cancelAnimationFrame(request);
    };
  }, [frameRef, enabled]);
}

/** The target angle, shifted by whole turns to lie closest to the current one. */
function nearestTurn(current: number, target: number): number {
  return target + Math.round((current - target) / 360) * 360;
}
