import type { DeckStep } from '../protocol';

export type DeckKeyAction =
  { readonly step: DeckStep } | { readonly exit: true };

const STEPS: ReadonlyMap<string, DeckStep> = new Map([
  ['ArrowLeft', 'previous'],
  ['ArrowUp', 'previous'],
  ['PageUp', 'previous'],
  ['ArrowRight', 'next'],
  ['ArrowDown', 'next'],
  ['PageDown', 'next'],
  [' ', 'next'],
  ['Home', 'first'],
  ['End', 'last'],
]);

/**
 * The keys a deck's viewer answers to, the same in the frame and in the app.
 * Escape leaves presentation mode and does nothing otherwise.
 */
export function deckKeyAction(
  key: string,
  presenting: boolean,
): DeckKeyAction | null {
  if (key === 'Escape') return presenting ? { exit: true } : null;
  const step = STEPS.get(key);
  return step === undefined ? null : { step };
}

/** A field someone types in keeps its arrow keys and spaces. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return (
    target.closest(
      'input, textarea, select, [contenteditable=""], [contenteditable="true"]',
    ) !== null
  );
}
