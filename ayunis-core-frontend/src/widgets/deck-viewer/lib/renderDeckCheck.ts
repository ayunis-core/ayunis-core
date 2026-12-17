import {
  buildSandboxSrcdoc,
  SandboxMessageType,
  type ColorScheme,
  type SandboxDataset,
  type SandboxImage,
  type SlideLayout,
} from '@ayunis/artifact-sandbox/srcdoc';
import runtimeUrl from '@ayunis/artifact-sandbox/runtime?url';
import {
  createCheckFrame,
  listenToCheckFrame,
  stringList,
  takeScreenshot,
  waitForReports,
  type CheckHooks,
  type SandboxReport,
} from '@/widgets/jsx-artifact-renderer/lib/checkFrame';
import { postToSandbox } from '@/widgets/jsx-artifact-renderer/lib/postToSandbox';
import { parseSlideLayouts } from '@/widgets/deck-viewer/lib/parseSlideLayouts';
import {
  DECK_CHECK_READY_TIMEOUT_MS,
  DECK_CHECK_VIEWPORT,
  type CheckedSlide,
  type DeckCheckRender,
  type SlideCheckRender,
} from '@/widgets/deck-viewer/model/deckCheck';

// Charts animate in for up to 1.5 s by default.
const SETTLE_MS = 1_600;
const MEASURE_TIMEOUT_MS = 5_000;

export interface DeckCheckInput {
  readonly slides: readonly CheckedSlide[];
  readonly datasets: readonly SandboxDataset[];
  readonly images: readonly SandboxImage[];
  readonly colorScheme: ColorScheme;
  readonly language: string;
  /**
   * The slides to take screenshots of, in order, once the slides rendered
   * and were measured; null for none.
   */
  readonly screenshotOrder:
    | ((render: Omit<DeckCheckRender, 'screenshots'>) => readonly string[])
    | null;
  readonly signal: AbortSignal;
}

interface SlideReports {
  rendered: boolean;
  errors: string[];
  unavailableReads: string[];
  unavailableImages: string[];
}

interface DeckCheckState extends CheckHooks {
  readonly reports: Map<string, SlideReports>;
  readonly deckErrors: string[];
  layouts: Map<string, SlideLayout> | null;
}

function errorsFor(
  state: DeckCheckState,
  slideId: unknown,
): string[] | undefined {
  if (slideId === undefined) return state.deckErrors;
  return typeof slideId === 'string'
    ? state.reports.get(slideId)?.errors
    : undefined;
}

function recordError(state: DeckCheckState, data: SandboxReport): boolean {
  if (typeof data.message !== 'string') return false;
  const errors = errorsFor(state, data.slideId);
  if (!errors) return false;
  if (!errors.includes(data.message)) errors.push(data.message);
  return true;
}

/** Records a slide's error or ready signal, or the layouts; false otherwise. */
function recordReport(state: DeckCheckState, data: SandboxReport): boolean {
  if (data.type === SandboxMessageType.Error) return recordError(state, data);
  if (data.type === SandboxMessageType.Ready) {
    const slide =
      typeof data.slideId === 'string'
        ? state.reports.get(data.slideId)
        : undefined;
    if (!slide) return false;
    slide.rendered = true;
    slide.unavailableReads = stringList(data.unavailableDatasets);
    slide.unavailableImages = stringList(data.unavailableImages);
    return true;
  }
  if (data.type === SandboxMessageType.MeasureSlidesResult) {
    state.layouts = parseSlideLayouts(
      data.slides,
      new Set(state.reports.keys()),
    );
    return true;
  }
  return false;
}

function anyRendered(state: DeckCheckState): boolean {
  return [...state.reports.values()].some(({ rendered }) => rendered);
}

/**
 * Waits for every slide to report, then for charts to settle, and asks for
 * the layout of the slides that rendered.
 */
async function settle(
  frame: HTMLIFrameElement,
  state: DeckCheckState,
  signal: AbortSignal,
): Promise<void> {
  await waitForReports(state, DECK_CHECK_READY_TIMEOUT_MS, signal, () =>
    [...state.reports.values()].every(
      ({ rendered, errors }) => rendered || errors.length > 0,
    ),
  );
  if (!anyRendered(state)) return;
  await waitForReports(state, SETTLE_MS, signal);
  postToSandbox(frame, { type: SandboxMessageType.MeasureSlides });
  await waitForReports(
    state,
    MEASURE_TIMEOUT_MS,
    signal,
    () => state.layouts !== null,
  );
}

function slideRenders(state: DeckCheckState): Map<string, SlideCheckRender> {
  return new Map(
    [...state.reports].map(([id, reports]) => [
      id,
      {
        rendered: reports.rendered,
        errors: [...reports.errors],
        unavailableReads: reports.unavailableReads,
        unavailableImages: reports.unavailableImages,
        layout: state.layouts?.get(id) ?? null,
      },
    ]),
  );
}

/**
 * Renders the given slides of a deck version like the viewer does, each on
 * its 1280 × 720 stage, and collects per slide what went wrong: errors,
 * datasets read without rows, images it has none for, content outside the
 * stage and text that doesn't fit its box. Only what the sandbox posts is read.
 */
export async function renderDeckCheck(
  input: DeckCheckInput,
): Promise<DeckCheckRender> {
  const state: DeckCheckState = {
    reports: new Map(
      input.slides.map(({ id }) => [
        id,
        {
          rendered: false,
          errors: [],
          unavailableReads: [],
          unavailableImages: [],
        },
      ]),
    ),
    deckErrors: [],
    layouts: null,
  };
  const frame = createCheckFrame(
    buildSandboxSrcdoc({
      slides: input.slides.map(({ id, code }) => ({ id, code })),
      runtimeUrl: new URL(runtimeUrl, window.location.href).href,
      colorScheme: input.colorScheme,
      language: input.language,
    }),
    DECK_CHECK_VIEWPORT,
  );
  const stopListening = listenToCheckFrame(frame, state, (data) => {
    if (data.type !== SandboxMessageType.DataRequest) {
      return recordReport(state, data);
    }
    postToSandbox(frame, {
      type: SandboxMessageType.Data,
      datasets: input.datasets,
    });
    postToSandbox(frame, {
      type: SandboxMessageType.Images,
      images: input.images,
    });
    return false;
  });
  document.body.appendChild(frame);
  try {
    await settle(frame, state, input.signal);
    const render = {
      slides: slideRenders(state),
      deckErrors: [...state.deckErrors],
      measured: state.layouts !== null || !anyRendered(state),
    };
    const screenshots: { slideId: string; png: Blob | null }[] = [];
    for (const slideId of input.screenshotOrder?.(render) ?? []) {
      screenshots.push({
        slideId,
        png: await takeScreenshot(
          frame,
          state,
          { slideId, pixelRatio: 1 },
          input.signal,
        ),
      });
    }
    return { ...render, screenshots };
  } finally {
    stopListening();
    frame.remove();
  }
}
