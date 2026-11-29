import { useCallback, useEffect, useState } from 'react';

/**
 * Leaving takes two beats, the reverse of coming in: the card goes first,
 * then the frost over the app clears. Only then is the dialog closed.
 */
export type KeynoteExit = 'idle' | 'vanishing' | 'unfrosting';

export const UNFROST_MS = 2000;
export const VANISH_MS = 1200;

export function useKeynoteExit(open: boolean, onClosed: () => void) {
  const [exit, setExit] = useState<KeynoteExit>('idle');
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setExit('idle');
  }

  useEffect(() => {
    if (exit === 'vanishing') {
      const timeout = setTimeout(() => setExit('unfrosting'), VANISH_MS);
      return () => clearTimeout(timeout);
    }
    if (exit === 'unfrosting') {
      const timeout = setTimeout(onClosed, UNFROST_MS);
      return () => clearTimeout(timeout);
    }
  }, [exit, onClosed]);

  const leave = useCallback(
    () => setExit((current) => (current === 'idle' ? 'vanishing' : current)),
    [],
  );

  return { exit, leave };
}
