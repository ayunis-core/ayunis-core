import { useEffect, useState } from 'react';

/**
 * `hidden` → `blurred` (the app behind softens) → `revealed` (the keynote
 * rises in). The pause between them is what makes the entrance read as two
 * beats rather than one pop-up.
 */
export type KeynoteEntrance = 'hidden' | 'blurred' | 'revealed';

const RISE_AFTER_BLUR_MS = 1000;

export function useKeynoteEntrance(open: boolean): KeynoteEntrance {
  const [entrance, setEntrance] = useState<KeynoteEntrance>('hidden');
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setEntrance('hidden');
  }

  useEffect(() => {
    if (!open) return;
    // One frame first, so the unblurred state is painted and can transition.
    // A late frame (a background tab) must not undo the reveal.
    const frame = requestAnimationFrame(() =>
      setEntrance((current) => (current === 'hidden' ? 'blurred' : current)),
    );
    const timeout = setTimeout(
      () => setEntrance('revealed'),
      RISE_AFTER_BLUR_MS,
    );
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
    };
  }, [open]);

  return entrance;
}
