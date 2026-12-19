import '@tailwindcss/browser';
import * as React from 'react';
import { compileModule } from './compile';
import { resolveComponent } from './component';
import { readContent } from './content';
import { listenForData } from './data/listen';
import { datasetStore } from './data/store';
import { listenForImages } from './images/listen';
import { imageStore } from './images/store';
import { loadDeck } from './deck/load-deck';
import { listenForSlideDescribe } from './deck/describe/describe-slide';
import { listenForSlideMeasure } from './deck/measure-slides';
import { mountDeck } from './deck/mount-deck';
import { listenForDeckView } from './deck/view-store';
import { disableWebRtc } from './disable-webrtc';
import { evaluateModule, evaluateModules } from './evaluate';
import { listenForPngExport } from './export-png';
import {
  BASE_STYLES,
  createParentChannel,
  describeError,
  type ParentChannel,
} from './messages';
import { DECK_LIBRARIES, LIBRARIES } from './libraries';
import { createRequire } from './modules';
import { mountComponent } from './mount';
import { listenForRuntimeErrors } from './runtime-errors';
import type { DeckViewState, SandboxSlide } from './protocol';
import { followColorScheme, installStyles } from './theme';

function prepareDocument(): HTMLElement {
  installStyles();
  const style = document.createElement('style');
  style.textContent = BASE_STYLES;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.id = 'root';
  document.body.prepend(root);
  return root;
}

async function startJsx(
  source: string,
  channel: ParentChannel,
  container: HTMLElement,
): Promise<void> {
  const code = compileModule(source);
  const evaluated = await evaluateModule(code, {
    require: createRequire(LIBRARIES),
    React,
  });
  const component = resolveComponent(evaluated.exports, evaluated.app);
  listenForRuntimeErrors(channel.reportError, datasetStore);
  mountComponent(container, component, {
    store: datasetStore,
    onReady: () =>
      channel.reportReady({ datasets: datasetStore.unavailableReads() }),
  });
}

/** Each slide shows its own errors, so nothing covers the whole deck. */
async function startDeck(
  slides: readonly SandboxSlide[],
  viewer: DeckViewState | null,
  channel: ParentChannel,
  container: HTMLElement,
): Promise<void> {
  const view = viewer ? listenForDeckView(channel, viewer) : undefined;
  const scope = { require: createRequire(DECK_LIBRARIES), React };
  const deck = await loadDeck(slides, (factories) =>
    evaluateModules(factories, scope),
  );
  listenForRuntimeErrors((message) => channel.postError(message), datasetStore);
  listenForSlideMeasure(channel);
  listenForSlideDescribe(channel);
  mountDeck(container, deck, {
    store: datasetStore,
    images: imageStore,
    channel,
    view,
  });
}

async function start(channel: ParentChannel): Promise<void> {
  disableWebRtc(window);
  const container = prepareDocument();
  listenForPngExport(channel);
  followColorScheme(channel);
  // Before the data request, which the app answers with the images too.
  listenForImages(channel, imageStore);
  listenForData(channel, datasetStore);
  try {
    const content = readContent();
    if (content.mode === 'deck') {
      await startDeck(content.slides, content.viewer, channel, container);
    } else {
      await startJsx(content.source, channel, container);
    }
  } catch (error) {
    channel.reportError(describeError(error));
  }
}

// The app serves this script, so its origin is the embedding app's origin.
const runtimeScript = document.currentScript as HTMLScriptElement;
void start(createParentChannel(new URL(runtimeScript.src).origin));
