import {
  SandboxMessageType,
  type DeckNavigation,
  type SlideLayout,
} from './protocol';
import type { SlideDescription } from './slide-description';

const ERROR_ELEMENT_ID = '__jsx-error';

export interface ParentChannel {
  /** The app's origin, which serves the runtime and embeds the sandbox. */
  readonly appOrigin: string;
  /** Shows the error over the whole page and tells the app. */
  readonly reportError: (message: string) => void;
  /**
   * Only tells the app; a deck shows a slide's error on that slide. Without
   * a slide ID, no slide can be named.
   */
  readonly postError: (message: string, slideId?: string) => void;
  /**
   * The datasets the first render read without rows go along, for a check;
   * for a deck's slide, the images it showed none for too.
   */
  readonly reportReady: (
    unavailable: {
      readonly datasets: readonly string[];
      readonly images?: readonly string[];
    },
    slideId?: string,
  ) => void;
  readonly requestData: () => void;
  /** A slide's image names the slide, so the app can match it. */
  readonly reportPng: (
    result: ({ dataUrl: string } | { error: string }) & { slideId?: string },
  ) => void;
  readonly reportLayout: (slides: readonly SlideLayout[]) => void;
  readonly reportDescription: (
    result: { slideId: string } & (
      { slide: SlideDescription } | { error: string }
    ),
  ) => void;
  /** The app decides what a deck's viewer shows; the viewer only asks. */
  readonly navigate: (request: DeckNavigation) => void;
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
  // JSX artifacts' messages keep their shape: no slideId key at all.
  const slide = (slideId: string | undefined) =>
    slideId === undefined ? {} : { slideId };
  const postError = (message: string, slideId?: string) =>
    post({ type: SandboxMessageType.Error, message, ...slide(slideId) });
  return {
    appOrigin,
    reportError: (message) => {
      const element = errorElement();
      element.textContent = message;
      element.style.display = 'block';
      postError(message);
    },
    postError,
    reportReady: (unavailable, slideId) =>
      post({
        type: SandboxMessageType.Ready,
        unavailableDatasets: unavailable.datasets,
        ...(unavailable.images
          ? { unavailableImages: unavailable.images }
          : {}),
        ...slide(slideId),
      }),
    requestData: () => post({ type: SandboxMessageType.DataRequest }),
    reportPng: (result) =>
      post({ type: SandboxMessageType.ExportPngResult, ...result }),
    reportLayout: (slides) =>
      post({ type: SandboxMessageType.MeasureSlidesResult, slides }),
    reportDescription: (result) =>
      post({ type: SandboxMessageType.DescribeSlideResult, ...result }),
    navigate: (request) =>
      post({ type: SandboxMessageType.DeckNavigate, ...request }),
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
