import '@tailwindcss/browser';
import * as React from 'react';
import { compileModule } from './compile';
import { resolveComponent } from './component';
import { disableWebRtc } from './disable-webrtc';
import { evaluateModule } from './evaluate';
import { listenForPngExport } from './export-png';
import {
  BASE_STYLES,
  createParentChannel,
  describeError,
  type ParentChannel,
} from './messages';
import { LIBRARIES } from './libraries';
import { createRequire } from './modules';
import { mountComponent } from './mount';
import { SOURCE_ELEMENT_ID } from './protocol';
import { followColorScheme, installStyles } from './theme';

function readSource(): string {
  const island = document.getElementById(SOURCE_ELEMENT_ID);
  return island?.textContent ? (JSON.parse(island.textContent) as string) : '';
}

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

function listenForRuntimeErrors(channel: ParentChannel): void {
  window.addEventListener('error', (event) => {
    channel.reportError(describeError(event.error ?? event.message));
  });
  window.addEventListener('unhandledrejection', (event) => {
    channel.reportError(`Unhandled rejection: ${describeError(event.reason)}`);
  });
}

async function start(channel: ParentChannel): Promise<void> {
  disableWebRtc(window);
  const container = prepareDocument();
  listenForPngExport(channel);
  followColorScheme(channel);
  try {
    const code = compileModule(readSource());
    const evaluated = await evaluateModule(code, {
      require: createRequire(LIBRARIES),
      React,
    });
    const component = resolveComponent(evaluated.exports, evaluated.app);
    listenForRuntimeErrors(channel);
    mountComponent(container, component, channel.reportReady);
  } catch (error) {
    channel.reportError(describeError(error));
  }
}

// The app serves this script, so its origin is the embedding app's origin.
const runtimeScript = document.currentScript as HTMLScriptElement;
void start(createParentChannel(new URL(runtimeScript.src).origin));
