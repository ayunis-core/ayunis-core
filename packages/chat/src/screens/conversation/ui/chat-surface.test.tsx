import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChatSurface } from './chat-surface';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const CLIENT_HEIGHT = 400;

function surface(content: string) {
  return (
    <ChatSurface
      header={null}
      composer={<textarea aria-label="composer" />}
      content={content}
      resetKey="t1"
    />
  );
}

function renderSurface(content: string) {
  return render(surface(content));
}

function viewport(): HTMLDivElement {
  const element = document.querySelector<HTMLDivElement>(
    '.content-scroll-viewport',
  );
  if (!element) throw new Error('scroll viewport not rendered');
  return element;
}

function layOut(element: HTMLDivElement, scrollHeight: number) {
  Object.defineProperty(element, 'clientHeight', {
    configurable: true,
    value: CLIENT_HEIGHT,
  });
  Object.defineProperty(element, 'scrollHeight', {
    configurable: true,
    value: scrollHeight,
  });
}

function scrollTo(element: HTMLDivElement, scrollTop: number) {
  element.scrollTop = scrollTop;
  fireEvent.scroll(element);
}

function jumpArrow() {
  return screen.queryByRole('button', { name: 'chat.scrollToBottom' });
}

describe('ChatSurface jump to latest message', () => {
  it('shows the arrow only while the user views earlier messages', () => {
    renderSurface('answer');
    const element = viewport();
    layOut(element, 2000);

    scrollTo(element, 2000 - CLIENT_HEIGHT);
    expect(jumpArrow()).toBeNull();

    scrollTo(element, 300);
    expect(jumpArrow()).not.toBeNull();

    scrollTo(element, 2000 - CLIENT_HEIGHT);
    expect(jumpArrow()).toBeNull();
  });

  it('jumps to the latest message on click and keeps following new content', () => {
    const { rerender } = renderSurface('answer');
    const element = viewport();
    layOut(element, 2000);
    scrollTo(element, 2000 - CLIENT_HEIGHT);
    scrollTo(element, 300);

    fireEvent.click(jumpArrow()!);

    expect(element.scrollTop).toBe(2000);
    expect(jumpArrow()).toBeNull();

    // The jump's own scroll event lands after streamed content has grown.
    layOut(element, 2600);
    fireEvent.scroll(element);
    expect(jumpArrow()).toBeNull();

    rerender(surface('answer continues'));
    expect(element.scrollTop).toBe(2600);
  });

  it('notices an upward scroll that lands in the same event as an auto-scroll', () => {
    const { rerender } = renderSurface('answer');
    const element = viewport();
    layOut(element, 2000);
    scrollTo(element, 2000 - CLIENT_HEIGHT);

    layOut(element, 2600);
    rerender(surface('answer continues'));
    scrollTo(element, 2400 - CLIENT_HEIGHT);

    expect(jumpArrow()).not.toBeNull();
  });

  it('keeps keyboard focus in the chat after jumping with the keyboard', () => {
    renderSurface('answer');
    const element = viewport();
    layOut(element, 2000);
    scrollTo(element, 2000 - CLIENT_HEIGHT);
    scrollTo(element, 300);

    fireEvent.click(jumpArrow()!, { detail: 0 });

    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'composer' }),
    );
  });

  it('leaves focus alone after jumping with a pointer', () => {
    renderSurface('answer');
    const element = viewport();
    layOut(element, 2000);
    scrollTo(element, 2000 - CLIENT_HEIGHT);
    scrollTo(element, 300);

    fireEvent.click(jumpArrow()!, { detail: 1 });

    expect(document.activeElement).toBe(document.body);
  });
});
