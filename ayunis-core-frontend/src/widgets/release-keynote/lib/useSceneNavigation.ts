import { useCallback, useEffect, useState } from 'react';

const NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown', 'PageDown', ' ']);
const PREVIOUS_KEYS = new Set(['ArrowLeft', 'ArrowUp', 'PageUp']);

/** Arrow keys and space step through the scenes while the keynote is open. */
export function useSceneNavigation(sceneCount: number, enabled: boolean) {
  const [index, setIndex] = useState(0);
  const [wasEnabled, setWasEnabled] = useState(enabled);
  // Every opening starts from the first scene.
  if (enabled !== wasEnabled) {
    setWasEnabled(enabled);
    if (enabled) setIndex(0);
  }
  const next = useCallback(
    () => setIndex((current) => Math.min(current + 1, sceneCount - 1)),
    [sceneCount],
  );
  const previous = useCallback(
    () => setIndex((current) => Math.max(current - 1, 0)),
    [],
  );

  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      // Space and Enter keep activating a focused button.
      if (event.target instanceof HTMLButtonElement && event.key === ' ')
        return;
      if (NEXT_KEYS.has(event.key)) {
        event.preventDefault();
        next();
      } else if (PREVIOUS_KEYS.has(event.key)) {
        event.preventDefault();
        previous();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, next, previous]);

  return { index, setIndex, next, previous };
}
