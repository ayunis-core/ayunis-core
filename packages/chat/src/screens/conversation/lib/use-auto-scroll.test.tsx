import { fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useAutoScroll } from './use-auto-scroll';

function Conversation({ text }: Readonly<{ text: string }>) {
  const { scrollRef, handleScroll } = useAutoScroll(text);
  return (
    <div ref={scrollRef} onScroll={handleScroll}>
      {text}
    </div>
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('stops an in-flight follow when the reader scrolls up and resumes only at the bottom', () => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const { container, rerender } = render(<Conversation text="A" />);
  const view = container.firstElementChild as HTMLDivElement;
  let height = 450;
  Object.defineProperties(view, {
    clientHeight: { value: 400 },
    scrollHeight: { get: () => height },
  });
  rerender(<Conversation text="AB" />);
  vi.advanceTimersByTime(240);
  expect(view.scrollTop).toBeGreaterThan(0);
  expect(view.scrollTop).toBeLessThan(50);
  fireEvent.scroll(view);
  view.scrollTop = 5;
  fireEvent.scroll(view);
  height = 480;
  rerender(<Conversation text="ABC" />);
  vi.advanceTimersByTime(1200);
  expect(view.scrollTop).toBe(5);
  view.scrollTop = 80;
  fireEvent.scroll(view);
  height = 510;
  rerender(<Conversation text="ABCD" />);
  vi.advanceTimersByTime(1200);
  expect(view.scrollTop).toBe(110);
});
it.each([40, 50])(
  'never pulls the reader back after scrolling ahead to %i',
  (ahead) => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { container, rerender } = render(<Conversation text="A" />);
    const view = container.firstElementChild as HTMLDivElement;
    const height = 450;
    Object.defineProperties(view, {
      clientHeight: { value: 400 },
      scrollHeight: { get: () => height },
    });
    rerender(<Conversation text="AB" />);
    vi.advanceTimersByTime(240);
    expect(view.scrollTop).toBeGreaterThan(0);
    expect(view.scrollTop).toBeLessThan(50);
    fireEvent.scroll(view);
    view.scrollTop = ahead;
    fireEvent.scroll(view);
    vi.advanceTimersByTime(20);
    expect(view.scrollTop).toBeGreaterThanOrEqual(ahead);
  },
);
