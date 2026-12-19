import type { DatasetStore } from './data/store';
import { describeError, type ParentChannel } from './messages';

/**
 * Like render errors (see `mountComponent`), errors before the data arrives
 * don't count: code that assumes rows may fail on the empty ones, and the
 * component is mounted afresh with the data.
 */
export function listenForRuntimeErrors(
  channel: ParentChannel,
  store: DatasetStore,
): void {
  const report = (message: string) => {
    if (store.getSnapshot().loaded) channel.reportError(message);
  };
  window.addEventListener('error', (event) => {
    report(describeError(event.error ?? event.message));
  });
  window.addEventListener('unhandledrejection', (event) => {
    report(`Unhandled rejection: ${describeError(event.reason)}`);
  });
}
