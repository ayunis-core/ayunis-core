import {
  buildSandboxSrcdoc,
  SandboxMessageType,
  sandboxWindow,
  type ColorScheme,
  type SandboxDataset,
} from '@ayunis/artifact-sandbox/srcdoc';
import runtimeUrl from '@ayunis/artifact-sandbox/runtime?url';
import { isPngDataUrl } from '@/widgets/jsx-artifact-renderer/lib/isPngDataUrl';
import { postToSandbox } from '@/widgets/jsx-artifact-renderer/lib/postToSandbox';
import {
  CHECK_READY_TIMEOUT_MS,
  CHECK_VIEWPORT,
  type JsxCheckRender,
} from '@/widgets/jsx-artifact-renderer/model/jsxCheck';

// Charts animate in for up to 1.5 s by default.
const SETTLE_MS = 1_600;
// A failed start reports nothing after its error; the overlay just needs painting.
const AFTER_ERROR_MS = 300;
const SCREENSHOT_TIMEOUT_MS = 10_000;
// The longest edge a model gets, so a long page is cut rather than shrunk.
const MAX_SCREENSHOT_HEIGHT = 2048;

export interface JsxCheckInput {
  readonly source: string;
  readonly datasets: readonly SandboxDataset[];
  readonly colorScheme: ColorScheme;
  readonly language: string;
  readonly screenshot: boolean;
  readonly signal: AbortSignal;
}

interface CheckState {
  rendered: boolean;
  unavailableReads: string[];
  errors: string[];
  png?: (dataUrl: unknown) => void;
  changed?: () => void;
}

/**
 * A preview the user can't see, at a fixed viewport. It stays in the
 * viewport, under the app and transparent: Chrome throttles a cross-origin
 * frame outside the viewport, and the screenshot of one placed off-screen
 * never finished.
 */
function createCheckFrame(srcdoc: string): HTMLIFrameElement {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.title = 'check';
  Object.assign(frame.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: `${CHECK_VIEWPORT.width}px`,
    height: `${CHECK_VIEWPORT.height}px`,
    border: '0',
    opacity: '0',
    pointerEvents: 'none',
    zIndex: '-1',
  });
  frame.srcdoc = srcdoc;
  return frame;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

/** Records an error or the ready signal; false for anything else. */
function recordReport(
  state: CheckState,
  data: Record<string, unknown>,
): boolean {
  if (data.type === SandboxMessageType.Error) {
    if (typeof data.message !== 'string') return false;
    if (!state.errors.includes(data.message)) state.errors.push(data.message);
    return true;
  }
  if (data.type === SandboxMessageType.Ready) {
    state.rendered = true;
    state.unavailableReads = stringList(data.unavailableDatasets);
    return true;
  }
  return false;
}

function listen(
  frame: HTMLIFrameElement,
  state: CheckState,
  datasets: readonly SandboxDataset[],
): () => void {
  const handler = (event: MessageEvent) => {
    // The sandbox has no allow-same-origin, so its messages carry the
    // opaque origin "null"; the source check pins them to this frame.
    if (event.origin !== 'null') return;
    if (event.source !== sandboxWindow(frame)) return;
    const data = event.data as Record<string, unknown> | null;
    if (!data) return;
    if (data.type === SandboxMessageType.DataRequest) {
      postToSandbox(frame, { type: SandboxMessageType.Data, datasets });
    } else if (data.type === SandboxMessageType.ExportPngResult) {
      state.png?.(data.dataUrl);
    } else if (recordReport(state, data)) {
      state.changed?.();
    }
  };
  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
}

function abortError(): DOMException {
  return new DOMException('The check was cancelled.', 'AbortError');
}

/** Resolves after `ms`, or earlier once `until` holds after a change. */
function wait(
  state: CheckState,
  ms: number,
  signal: AbortSignal,
  until: () => boolean = () => false,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      state.changed = undefined;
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
    state.changed = () => {
      if (!until()) return;
      done();
      resolve();
    };
  });
}

function takeScreenshot(
  frame: HTMLIFrameElement,
  state: CheckState,
  signal: AbortSignal,
): Promise<Blob | null> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const cleanUp = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      state.png = undefined;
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
    state.png = (dataUrl) =>
      finish(isPngDataUrl(dataUrl) ? pngFromDataUrl(dataUrl) : null);
    postToSandbox(frame, {
      type: SandboxMessageType.ExportPng,
      pixelRatio: 1,
      maxHeight: MAX_SCREENSHOT_HEIGHT,
    });
  });
}

function pngFromDataUrl(dataUrl: string): Blob {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new Blob([bytes], { type: 'image/png' });
}

async function settle(state: CheckState, signal: AbortSignal): Promise<void> {
  await wait(
    state,
    CHECK_READY_TIMEOUT_MS,
    signal,
    () => state.rendered || state.errors.length > 0,
  );
  if (state.rendered) await wait(state, SETTLE_MS, signal);
  else if (state.errors.length > 0) await wait(state, AFTER_ERROR_MS, signal);
}

/**
 * Renders a JSX artifact version like the preview does and collects what
 * went wrong: runtime errors (failed imports included) and datasets read
 * without rows. Only what the sandbox posts is read; the frame stays isolated.
 */
export async function renderJsxCheck(
  input: JsxCheckInput,
): Promise<JsxCheckRender> {
  const state: CheckState = {
    rendered: false,
    unavailableReads: [],
    errors: [],
  };
  const frame = createCheckFrame(
    buildSandboxSrcdoc({
      source: input.source,
      runtimeUrl: new URL(runtimeUrl, window.location.href).href,
      colorScheme: input.colorScheme,
      language: input.language,
    }),
  );
  const stopListening = listen(frame, state, input.datasets);
  document.body.appendChild(frame);
  try {
    await settle(state, input.signal);
    const screenshot = input.screenshot
      ? await takeScreenshot(frame, state, input.signal)
      : null;
    return {
      rendered: state.rendered,
      errors: [...state.errors],
      unavailableReads: state.unavailableReads,
      screenshot,
    };
  } finally {
    stopListening();
    frame.remove();
  }
}
