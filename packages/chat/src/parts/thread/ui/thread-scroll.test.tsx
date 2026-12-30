import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThreadProvider } from '#/engine/index.ts';
import {
  renderWithQueryClient,
  serveChatApi,
  serveThreads,
} from '#/test-host/serve-chat-api.tsx';
import { Thread } from '#/parts/thread/index.ts';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const CLIENT_HEIGHT = 400;
const thread = { id: 't1', title: 'Chat', messages: [], piiMasks: [] };

function renderThread() {
  const rendered = renderWithQueryClient(
    <ThreadProvider threadId={thread.id}>
      <Thread.Root>
        <Thread.Viewport>answer</Thread.Viewport>
        <Thread.Footer>
          <Thread.ScrollToBottom />
          <textarea aria-label="composer" />
        </Thread.Footer>
      </Thread.Root>
    </ThreadProvider>,
    [thread],
  );
  /** A change of the thread, such as a streamed answer, as the scope sees it. */
  const continueThread = (title: string) =>
    act(async () => {
      serveThreads([{ ...thread, title }], rendered.client);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  return { continueThread };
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

beforeEach(() => {
  serveChatApi();
});

describe('Thread jump to latest message', () => {
  it('shows the arrow only while the user views earlier messages', () => {
    renderThread();
    const element = viewport();
    layOut(element, 2000);

    scrollTo(element, 2000 - CLIENT_HEIGHT);
    expect(jumpArrow()).toBeNull();

    scrollTo(element, 300);
    expect(jumpArrow()).not.toBeNull();

    scrollTo(element, 2000 - CLIENT_HEIGHT);
    expect(jumpArrow()).toBeNull();
  });

  it('jumps to the latest message on click and keeps following new content', async () => {
    const { continueThread } = renderThread();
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

    await continueThread('answer continues');
    expect(element.scrollTop).toBe(2600);
  });

  it('notices an upward scroll that lands in the same event as an auto-scroll', async () => {
    const { continueThread } = renderThread();
    const element = viewport();
    layOut(element, 2000);
    scrollTo(element, 2000 - CLIENT_HEIGHT);

    layOut(element, 2600);
    await continueThread('answer continues');
    scrollTo(element, 2400 - CLIENT_HEIGHT);

    expect(jumpArrow()).not.toBeNull();
  });

  it('keeps keyboard focus in the chat after jumping with the keyboard', () => {
    renderThread();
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
    renderThread();
    const element = viewport();
    layOut(element, 2000);
    scrollTo(element, 2000 - CLIENT_HEIGHT);
    scrollTo(element, 300);

    fireEvent.click(jumpArrow()!, { detail: 1 });

    expect(document.activeElement).toBe(document.body);
  });
});
