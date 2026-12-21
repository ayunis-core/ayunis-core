import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDatasetStore } from '../data/store';
import { SandboxMessageType, type DeckViewState } from '../protocol';
import { installLayoutStubs, renderDeck } from './test-support';
import { listenForDeckView } from './view-store';

const APP_ORIGIN = 'https://app.example';

const slides = Array.from({ length: 6 }, (_, index) => ({
  id: `s${index + 1}`,
  code: `export default function Slide() { return <h2>Slide ${index + 1}</h2>; }`,
}));

/** Lets a test say which thumbnails came near the visible part of the rail. */
const observed: {
  callback: IntersectionObserverCallback;
  targets: Element[];
}[] = [];

beforeAll(() => {
  installLayoutStubs();
  globalThis.IntersectionObserver = class {
    constructor(callback: IntersectionObserverCallback) {
      observed.push({ callback, targets: [] });
    }
    observe(target: Element) {
      observed.at(-1)?.targets.push(target);
    }
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  document.body.innerHTML = '';
  observed.length = 0;
});

async function bringNear(ids: readonly string[]) {
  const { callback, targets } = observed.at(-1)!;
  await act(async () => {
    callback(
      targets
        .filter((target) =>
          ids.includes(target.getAttribute('data-thumbnail-id') ?? ''),
        )
        .map(
          (target) =>
            ({ target, isIntersecting: true }) as IntersectionObserverEntry,
        ),
      {} as IntersectionObserver,
    );
    await Promise.resolve();
  });
}

async function postFromApp(
  message: Record<string, unknown>,
  origin = APP_ORIGIN,
) {
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', { data: message, origin }),
    );
    await Promise.resolve();
  });
}

async function renderViewer(initial: DeckViewState) {
  const store = createDatasetStore();
  const view = listenForDeckView({ appOrigin: APP_ORIGIN }, initial);
  const rendered = await renderDeck(slides, store, view);
  await act(async () => {
    store.receive([]);
    await Promise.resolve();
  });
  const mainSlides = () =>
    [...rendered.container.querySelectorAll('[data-slide-id]')].map((s) =>
      s.getAttribute('data-slide-id'),
    );
  const currentSlide = () =>
    rendered.container
      .querySelector('[data-slide-id][data-current]')
      ?.getAttribute('data-slide-id');
  return { ...rendered, mainSlides, currentSlide };
}

describe('deck viewer', () => {
  it('renders the current slide and its neighbours on the stage, not the whole deck', async () => {
    const { mainSlides, currentSlide } = await renderViewer({
      slideId: 's3',
      presenting: false,
    });

    expect(currentSlide()).toBe('s3');
    expect(mainSlides()).toEqual(['s2', 's3', 's4']);
  });

  // Thumbnails render one per frame, so the test waits for them.
  it('renders a thumbnail only once it comes near the visible part of the list, and keeps it', async () => {
    const { container } = await renderViewer({
      slideId: 's1',
      presenting: false,
    });
    const renderedThumbnails = () =>
      [
        ...container.querySelectorAll(
          '[data-thumbnail-id]:has(.ayunis-slide-stage)',
        ),
      ].map((t) => t.getAttribute('data-thumbnail-id'));

    expect(renderedThumbnails()).toEqual([]);
    await bringNear(['s1', 's2']);
    await vi.waitFor(() => expect(renderedThumbnails()).toEqual(['s1', 's2']));
    await bringNear(['s5']);
    await vi.waitFor(() =>
      expect(renderedThumbnails()).toEqual(['s1', 's2', 's5']),
    );
  });

  it('shows the slide the app names, and ignores views from another origin', async () => {
    const { currentSlide } = await renderViewer({
      slideId: 's1',
      presenting: false,
    });

    await postFromApp({
      type: SandboxMessageType.DeckView,
      slideId: 's5',
      presenting: false,
    });
    expect(currentSlide()).toBe('s5');

    await postFromApp(
      { type: SandboxMessageType.DeckView, slideId: 's2', presenting: false },
      'https://elsewhere.example',
    );
    expect(currentSlide()).toBe('s5');
  });

  it('asks the app for the slide of a clicked thumbnail and for steps by key, without moving itself', async () => {
    const { channel, container, currentSlide } = await renderViewer({
      slideId: 's2',
      presenting: false,
    });

    container
      .querySelectorAll<HTMLButtonElement>('[data-testid="deck-thumbnail"]')[4]
      ?.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(channel.navigate.mock.calls).toEqual([
      [{ slideId: 's5' }],
      [{ step: 'next' }],
      [{ step: 'last' }],
    ]);
    expect(currentSlide()).toBe('s2');
  });

  it('asks to leave presentation mode on Escape while presenting', async () => {
    const { channel } = await renderViewer({
      slideId: 's2',
      presenting: true,
    });

    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(channel.navigate.mock.calls).toEqual([
      [{ step: 'next' }],
      [{ exit: true }],
    ]);
  });
});
