import { toPng } from 'html-to-image';
import { slideStages } from './deck/stages';
import { describeError, type ParentChannel } from './messages';
import { SandboxMessageType, SLIDE_HEIGHT, SLIDE_WIDTH } from './protocol';

const DEFAULT_PIXEL_RATIO = 2;

interface ExportRequest {
  readonly type?: unknown;
  readonly pixelRatio?: unknown;
  readonly maxHeight?: unknown;
  readonly slideId?: unknown;
}

function positive(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

/**
 * The user's export is the page's content. A check asks for its own scale and
 * a `maxHeight`: it gets at least the viewport, so a failed render still shows
 * its error, and a long page is cut rather than shrunk illegibly by the model.
 */
function exportOptions(request: ExportRequest): {
  pixelRatio: number;
  height?: number;
} {
  const pixelRatio = positive(request.pixelRatio) ?? DEFAULT_PIXEL_RATIO;
  const maxHeight = positive(request.maxHeight);
  if (maxHeight === undefined) return { pixelRatio };
  const pageHeight = Math.max(document.body.scrollHeight, window.innerHeight);
  return { pixelRatio, height: Math.min(pageHeight, maxHeight) };
}

/** A slide's stage at its own size, whatever scale the deck shows it at. */
function exportSlide(slideId: string, request: ExportRequest): Promise<string> {
  const stage = slideStages().get(slideId);
  if (!stage) return Promise.reject(new Error(`No slide ${slideId}.`));
  return toPng(stage, {
    pixelRatio: positive(request.pixelRatio) ?? DEFAULT_PIXEL_RATIO,
    width: SLIDE_WIDTH,
    height: SLIDE_HEIGHT,
    style: { transform: 'none' },
  });
}

export function listenForPngExport(channel: ParentChannel): void {
  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.origin !== channel.appOrigin) return;
    const data = event.data as ExportRequest | null;
    if (data?.type !== SandboxMessageType.ExportPng) return;
    const slideId = typeof data.slideId === 'string' ? data.slideId : undefined;
    const slide = slideId === undefined ? {} : { slideId };
    const exported =
      slideId === undefined
        ? toPng(document.body, exportOptions(data))
        : exportSlide(slideId, data);
    exported
      .then((dataUrl) => channel.reportPng({ dataUrl, ...slide }))
      .catch((error: unknown) =>
        channel.reportPng({ error: describeError(error), ...slide }),
      );
  });
}
