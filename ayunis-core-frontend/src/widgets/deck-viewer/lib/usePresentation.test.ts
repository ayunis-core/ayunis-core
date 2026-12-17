import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePresentation } from './usePresentation';

let fullscreenElement: Element | null = null;

function setFullscreen(element: Element | null) {
  fullscreenElement = element;
  document.dispatchEvent(new Event('fullscreenchange'));
}

describe('usePresentation', () => {
  let container: HTMLDivElement;
  let enter: () => void;

  beforeEach(() => {
    fullscreenElement = null;
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fullscreenElement,
    });
    document.exitFullscreen = vi.fn(() => {
      setFullscreen(null);
      return Promise.resolve();
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    // The browser enters full screen some time after the request.
    container.requestFullscreen = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          enter = () => {
            setFullscreen(container);
            resolve();
          };
        }),
    );
  });

  afterEach(() => {
    container.remove();
  });

  it('ends presentation mode when the browser leaves full screen', () => {
    const { result } = renderHook(() =>
      usePresentation({ current: container }),
    );

    act(() => result.current.start());
    act(() => enter());
    expect(result.current.presenting).toBe(true);
    act(() => setFullscreen(null));

    expect(result.current.presenting).toBe(false);
  });

  it('leaves full screen that arrives after presentation mode ended', () => {
    const { result } = renderHook(() =>
      usePresentation({ current: container }),
    );

    act(() => result.current.start());
    act(() => result.current.stop());
    act(() => enter());

    expect(result.current.presenting).toBe(false);
    expect(document.fullscreenElement).toBeNull();
  });
});
