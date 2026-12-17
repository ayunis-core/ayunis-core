import {
  buildSandboxSrcdoc,
  SandboxMessageType,
  type SandboxDataset,
  type SandboxImage,
  type SandboxSlide,
  type SlideDescription,
} from '@ayunis/artifact-sandbox/srcdoc';
import runtimeUrl from '@ayunis/artifact-sandbox/runtime?url';
import {
  createCheckFrame,
  listenToCheckFrame,
  waitForReports,
  type CheckHooks,
  type SandboxReport,
} from '@/widgets/jsx-artifact-renderer/lib/checkFrame';
import { postToSandbox } from '@/widgets/jsx-artifact-renderer/lib/postToSandbox';
import { parseSlideDescription } from '@/widgets/deck-viewer/lib/parseSlideDescription';
import { DECK_CHECK_VIEWPORT } from '@/widgets/deck-viewer/model/deckCheck';

// Every slide renders before the export reads it; a long deck on a slow
// computer takes a while.
const READY_TIMEOUT_MS = 60_000;
// Charts animate in for up to 1.5 s by default.
const SETTLE_MS = 1_600;
const DESCRIBE_TIMEOUT_MS = 60_000;

export interface DeckExportInput {
  readonly slides: readonly SandboxSlide[];
  readonly datasets: readonly SandboxDataset[];
  readonly images: readonly SandboxImage[];
  readonly language: string;
  readonly signal: AbortSignal;
}

interface ExportState extends CheckHooks {
  readonly reported: Set<string>;
  readonly described: Map<string, SlideDescription | string>;
}

function recordReport(state: ExportState, data: SandboxReport): boolean {
  const { slideId } = data;
  if (typeof slideId !== 'string') return false;
  if (
    data.type === SandboxMessageType.Ready ||
    data.type === SandboxMessageType.Error
  ) {
    state.reported.add(slideId);
    return true;
  }
  if (data.type !== SandboxMessageType.DescribeSlideResult) return false;
  const slide = parseSlideDescription(data.slide);
  state.described.set(
    slideId,
    slide?.slideId === slideId
      ? slide
      : `Slide ${slideId} was not described: ${String(data.error)}`,
  );
  return true;
}

async function describe(
  frame: HTMLIFrameElement,
  state: ExportState,
  slideId: string,
  signal: AbortSignal,
): Promise<SlideDescription> {
  postToSandbox(frame, { type: SandboxMessageType.DescribeSlide, slideId });
  await waitForReports(state, DESCRIBE_TIMEOUT_MS, signal, () =>
    state.described.has(slideId),
  );
  const described = state.described.get(slideId);
  if (described === undefined) {
    throw new Error(`Slide ${slideId} was not described in time.`);
  }
  if (typeof described === 'string') throw new Error(described);
  return described;
}

/**
 * Renders every slide of a deck version in a frame the user doesn't see, as
 * the viewer would show it in light mode, and has the sandbox describe each
 * slide as PowerPoint objects, one after the other.
 */
export async function renderDeckExport(
  input: DeckExportInput,
): Promise<SlideDescription[]> {
  const state: ExportState = { reported: new Set(), described: new Map() };
  const frame = createCheckFrame(
    buildSandboxSrcdoc({
      slides: input.slides,
      runtimeUrl: new URL(runtimeUrl, window.location.href).href,
      colorScheme: 'light',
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
    await waitForReports(state, READY_TIMEOUT_MS, input.signal, () =>
      input.slides.every(({ id }) => state.reported.has(id)),
    );
    await waitForReports(state, SETTLE_MS, input.signal);
    const described: SlideDescription[] = [];
    for (const { id } of input.slides) {
      described.push(await describe(frame, state, id, input.signal));
    }
    return described;
  } finally {
    stopListening();
    frame.remove();
  }
}
