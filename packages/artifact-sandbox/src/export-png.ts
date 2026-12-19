import { toPng } from 'html-to-image';
import { describeError, type ParentChannel } from './messages';
import { SandboxMessageType } from './protocol';

const DEFAULT_PIXEL_RATIO = 2;

interface ExportRequest {
  readonly type?: unknown;
  readonly pixelRatio?: unknown;
  readonly maxHeight?: unknown;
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

export function listenForPngExport(channel: ParentChannel): void {
  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.origin !== channel.appOrigin) return;
    const data = event.data as ExportRequest | null;
    if (data?.type !== SandboxMessageType.ExportPng) return;
    toPng(document.body, exportOptions(data))
      .then((dataUrl) => channel.reportPng({ dataUrl }))
      .catch((error: unknown) =>
        channel.reportPng({ error: describeError(error) }),
      );
  });
}
