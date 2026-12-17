import {
  SandboxMessageType,
  sandboxWindow,
} from '@ayunis/artifact-sandbox/srcdoc';
import { isPngDataUrl } from '@/widgets/jsx-artifact-renderer/lib/isPngDataUrl';
import { postToSandbox } from '@/widgets/jsx-artifact-renderer/lib/postToSandbox';

const SCREENSHOT_TIMEOUT_MS = 10_000;

export type SandboxReport = Readonly<Record<string, unknown>>;

/** Where a running check hears about the sandbox's reports. */
export interface CheckHooks {
  /** Called after a report changed what the check knows. */
  changed?: () => void;
  /** Called with every `export-png-result`. */
  png?: (report: SandboxReport) => void;
}

/**
 * A preview the user can't see, at a fixed viewport. It stays in the
 * viewport, under the app and transparent: Chrome throttles a cross-origin
 * frame outside the viewport, and the screenshot of one placed off-screen
 * never finished.
 */
export function createCheckFrame(
  srcdoc: string,
  viewport: { readonly width: number; readonly height: number },
): HTMLIFrameElement {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.title = 'check';
  Object.assign(frame.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: `${viewport.width}px`,
    height: `${viewport.height}px`,
    border: '0',
    opacity: '0',
    pointerEvents: 'none',
    zIndex: '-1',
  });
  frame.srcdoc = srcdoc;
  return frame;
}

/**
 * Hands the check frame's reports to `onReport` and its PNGs to the hooks.
 * Returns the function that stops listening.
 */
export function listenToCheckFrame(
  frame: HTMLIFrameElement,
  hooks: CheckHooks,
  onReport: (report: SandboxReport) => boolean,
): () => void {
  const handler = (event: MessageEvent) => {
    // The sandbox has no allow-same-origin, so its messages carry the
    // opaque origin "null"; the source check pins them to this frame.
    if (event.origin !== 'null') return;
    if (event.source !== sandboxWindow(frame)) return;
    const data = event.data as SandboxReport | null;
    if (typeof data !== 'object' || data === null) return;
    if (data.type === SandboxMessageType.ExportPngResult) {
      hooks.png?.(data);
    } else if (onReport(data)) {
      hooks.changed?.();
    }
  };
  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
}

export function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

export function abortError(): DOMException {
  return new DOMException('The check was cancelled.', 'AbortError');
}

/** Resolves after `ms`, or earlier once `until` holds after a change. */
export function waitForReports(
  hooks: CheckHooks,
  ms: number,
  signal: AbortSignal,
  until: () => boolean = () => false,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      hooks.changed = undefined;
    };
    const onAbort = () => {
      done();
      reject(abortError());
    };
    const timer = setTimeout(() => {
      done();
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort);
    hooks.changed = () => {
      if (!until()) return;
      done();
      resolve();
    };
  });
}

export function pngFromDataUrl(dataUrl: string): Blob {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new Blob([bytes], { type: 'image/png' });
}

/**
 * Asks the sandbox for a PNG with `request`'s options; null when it fails or
 * takes too long. With a `slideId`, only the answer for that slide counts.
 */
export function takeScreenshot(
  frame: HTMLIFrameElement,
  hooks: CheckHooks,
  request: Readonly<Record<string, unknown>>,
  signal: AbortSignal,
): Promise<Blob | null> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const cleanUp = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      hooks.png = undefined;
    };
    const finish = (blob: Blob | null) => {
      cleanUp();
      resolve(blob);
    };
    const onAbort = () => {
      cleanUp();
      reject(abortError());
    };
    const timer = setTimeout(() => finish(null), SCREENSHOT_TIMEOUT_MS);
    signal.addEventListener('abort', onAbort);
    hooks.png = (report) => {
      if (report.slideId !== request.slideId) return;
      finish(
        isPngDataUrl(report.dataUrl) ? pngFromDataUrl(report.dataUrl) : null,
      );
    };
    postToSandbox(frame, { ...request, type: SandboxMessageType.ExportPng });
  });
}
