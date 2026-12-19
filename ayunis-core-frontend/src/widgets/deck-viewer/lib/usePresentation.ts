import { useEffect, useRef, useState, type RefObject } from 'react';

async function enterFullscreen(element: HTMLElement): Promise<void> {
  try {
    await element.requestFullscreen();
  } catch {
    // Refused or unsupported (iPhone Safari): the element covers the window.
  }
}

function leaveFullscreen(element: HTMLElement | null): void {
  if (element && document.fullscreenElement === element) {
    document.exitFullscreen().catch(() => undefined);
  }
}

/**
 * Presentation mode: the element goes full screen. Where the browser
 * refuses, the element covers the window instead (the caller styles it
 * while `presenting`). Leaving full screen with the browser's own Escape
 * ends presentation mode too.
 */
export function usePresentation(element: RefObject<HTMLElement | null>) {
  const [presenting, setPresenting] = useState(false);
  // Full screen arrives after the request; presentation may have ended by then.
  const wantedRef = useRef(false);

  const start = () => {
    wantedRef.current = true;
    setPresenting(true);
    const target = element.current;
    if (!target) return;
    target.focus();
    void enterFullscreen(target);
  };

  const stop = () => {
    wantedRef.current = false;
    setPresenting(false);
    leaveFullscreen(element.current);
  };

  useEffect(() => {
    let wasFullscreen = false;
    const onChange = () => {
      const target = element.current;
      const isFullscreen =
        target !== null && document.fullscreenElement === target;
      if (isFullscreen && !wantedRef.current) leaveFullscreen(target);
      if (wasFullscreen && !isFullscreen) {
        wantedRef.current = false;
        setPresenting(false);
      }
      wasFullscreen = isFullscreen;
    };
    document.addEventListener('fullscreenchange', onChange);
    // Removing the element from the page ends its full screen.
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [element]);

  return { presenting, start, stop };
}
