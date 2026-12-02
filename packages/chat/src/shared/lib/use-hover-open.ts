import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';

const OPEN_DELAY_MS = 200;
const CLOSE_DELAY_MS = 150;

/**
 * Open state for a card that opens while the pointer rests on its trigger,
 * stays open while the pointer moves over to the card, and also opens on
 * click, Enter or Space. Spread `trigger` on the trigger element (with
 * `anchor` as its ref) and `card` on the card.
 */
export function useHoverOpen() {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const anchor = useRef<HTMLSpanElement>(null);

  const schedule = useCallback((next: boolean, delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), delay);
  }, []);

  const change = useCallback((next: boolean) => {
    clearTimeout(timer.current);
    setOpen(next);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const hover = {
    onMouseEnter: () => schedule(true, OPEN_DELAY_MS),
    onMouseLeave: () => schedule(false, CLOSE_DELAY_MS),
  };
  return {
    open,
    setOpen: change,
    anchor,
    trigger: {
      ...hover,
      onClick: () => change(true),
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        change(!open);
      },
    },
    card: {
      ...hover,
      // A click on the trigger keeps the card open instead of dismissing it.
      onPointerDownOutside: (event: {
        target: EventTarget | null;
        preventDefault: () => void;
      }) => {
        if (anchor.current?.contains(event.target as Node)) {
          event.preventDefault();
        }
      },
    },
  };
}
