import { SandboxMessageType } from './protocol';

const ERROR_ELEMENT_ID = '__jsx-error';

export interface ParentChannel {
  /** The app's origin, which serves the runtime and embeds the sandbox. */
  readonly appOrigin: string;
  readonly reportError: (message: string) => void;
  /** The datasets the first render read without rows go along, for a check. */
  readonly reportReady: (unavailableDatasets: readonly string[]) => void;
  readonly requestData: () => void;
  readonly reportPng: (result: { dataUrl: string } | { error: string }) => void;
}

function errorElement(): HTMLElement {
  const existing = document.getElementById(ERROR_ELEMENT_ID);
  if (existing) return existing;
  const element = document.createElement('pre');
  element.id = ERROR_ELEMENT_ID;
  document.body.appendChild(element);
  return element;
}

export function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.stack ? `${error.message}\n${error.stack}` : error.message;
  }
  return String(error);
}

export function createParentChannel(appOrigin: string): ParentChannel {
  // The parent is the script-less wrapper; the app embeds the wrapper.
  const post = (message: Record<string, unknown>) =>
    window.parent.parent.postMessage(message, appOrigin);
  return {
    appOrigin,
    reportError: (message) => {
      const element = errorElement();
      element.textContent = message;
      element.style.display = 'block';
      post({ type: SandboxMessageType.Error, message });
    },
    reportReady: (unavailableDatasets) =>
      post({ type: SandboxMessageType.Ready, unavailableDatasets }),
    requestData: () => post({ type: SandboxMessageType.DataRequest }),
    reportPng: (result) =>
      post({ type: SandboxMessageType.ExportPngResult, ...result }),
  };
}

export const BASE_STYLES = `
html, body, #root { margin: 0; padding: 0; min-height: 100%; }
body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
#${ERROR_ELEMENT_ID} {
  position: fixed; inset: 0; margin: 0; padding: 1rem;
  background: #fff5f5; color: #991b1b;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  white-space: pre-wrap; overflow: auto; display: none;
}`;
