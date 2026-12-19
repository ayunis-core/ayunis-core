import { act } from 'react';
import * as React from 'react';
import { vi } from 'vitest';
import type { DatasetStore } from '../data/store';
import { createImageStore, type ImageStore } from '../images/store';
import { factoryList, runFactories, type ModuleFactory } from '../evaluate';
import { DECK_LIBRARIES } from '../libraries';
import type { ParentChannel } from '../messages';
import { createRequire } from '../modules';
import type { SandboxSlide } from '../protocol';
import { loadDeck } from './load-deck';
import { mountDeck } from './mount-deck';
import type { DeckViewStore } from './view-store';

/**
 * The runtime's deck script, as one function: like the inline script, one
 * syntax error in it stops every slide. jsdom runs inline scripts in another
 * global than the test's, so the factories are built here.
 */
function evaluateTogether(factories: readonly string[]) {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval, sonarjs/code-eval -- test-only stand-in for the inline script
  const load = new Function(
    `return ${factoryList(factories)};`,
  ) as () => ModuleFactory[];
  return Promise.resolve(
    runFactories(load(), { require: createRequire(DECK_LIBRARIES), React }),
  );
}

export function deckChannel() {
  return {
    appOrigin: 'https://app.example',
    reportError: vi.fn<ParentChannel['reportError']>(),
    postError: vi.fn<ParentChannel['postError']>(),
    reportReady: vi.fn<ParentChannel['reportReady']>(),
    requestData: vi.fn<ParentChannel['requestData']>(),
    reportPng: vi.fn<ParentChannel['reportPng']>(),
    reportLayout: vi.fn<ParentChannel['reportLayout']>(),
    reportDescription: vi.fn<ParentChannel['reportDescription']>(),
    navigate: vi.fn<ParentChannel['navigate']>(),
  };
}

/** An image store that already holds the deck's images: none, by default. */
export function deliveredImages(
  images: Parameters<ImageStore['receive']>[0] = [],
): ImageStore {
  const store = createImageStore();
  store.receive(images);
  return store;
}

/** Compiles, runs and mounts the slides as deck mode does. */
export async function renderDeck(
  slides: readonly SandboxSlide[],
  store: DatasetStore,
  view?: DeckViewStore,
  images: ImageStore = deliveredImages(),
) {
  const channel = deckChannel();
  const container = document.createElement('div');
  document.body.appendChild(container);
  const deck = await loadDeck(slides, evaluateTogether);
  await act(async () => {
    mountDeck(container, deck, { store, images, channel, view });
    await Promise.resolve();
  });
  const stage = (id: string) =>
    container.querySelector<HTMLElement>(
      `[data-slide-id="${id}"] [data-testid="slide-stage"]`,
    );
  return { channel, container, stage };
}

/** jsdom lays nothing out; recharts and the deck only need these to exist. */
export function installLayoutStubs(): void {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  globalThis.DOMMatrixReadOnly ??= class {
    m22 = 1;
  } as unknown as typeof DOMMatrixReadOnly;
}
