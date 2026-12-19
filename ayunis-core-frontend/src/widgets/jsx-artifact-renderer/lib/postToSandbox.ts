import { sandboxWindow } from '@ayunis/artifact-sandbox/srcdoc';

export function postToSandbox(
  preview: HTMLIFrameElement | null,
  message: Readonly<Record<string, unknown>>,
): void {
  // Sandboxed srcdoc iframes have a null origin, so '*' is the only usable target.
  // eslint-disable-next-line sonarjs/post-message -- srcdoc sandbox has null origin; no specific target origin exists
  sandboxWindow(preview)?.postMessage(message, '*');
}
