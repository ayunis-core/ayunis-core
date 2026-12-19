import {
  SandboxMessageType,
  sandboxWindow,
  SLIDE_WIDTH,
} from '@ayunis/artifact-sandbox/srcdoc';
import { Button } from '@ayunis/ui/components/button';
import { Download } from 'lucide-react';
import { useEffect, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { saveBlobAs } from '@/shared/lib/save-blob-as';
import { showError } from '@/shared/lib/toast';
import { pngFromDataUrl } from '@/widgets/jsx-artifact-renderer/lib/checkFrame';
import { isPngDataUrl } from '@/widgets/jsx-artifact-renderer/lib/isPngDataUrl';
import { postToSandbox } from '@/widgets/jsx-artifact-renderer/lib/postToSandbox';

// A slide exports at 1920 × 1080, whatever size the viewer shows it at.
const PNG_PIXEL_RATIO = 1920 / SLIDE_WIDTH;
const EXPORT_TIMEOUT_MS = 15_000;

interface DeckExportButtonProps {
  readonly iframeRef: RefObject<HTMLIFrameElement | null>;
  /** The current slide; undefined while there is none. */
  readonly slideId: string | undefined;
  readonly position: number;
  readonly title: string;
}

function safeTitle(input: string): string {
  return input.replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'presentation';
}

interface ExportRequest {
  readonly slideId: string;
  readonly fileName: string;
}

// The sandbox has no allow-same-origin, so its messages carry the opaque
// origin "null", which each handler checks; this pins them to our iframe.
function isFromSandbox(
  event: MessageEvent,
  iframeRef: RefObject<HTMLIFrameElement | null>,
): boolean {
  return event.source === sandboxWindow(iframeRef.current);
}

/**
 * The slides of the shown frame that have rendered; the sandbox can export
 * only those. The caller keys the button by version, like the frame.
 */
function useRenderedSlides(
  iframeRef: RefObject<HTMLIFrameElement | null>,
): ReadonlySet<string> {
  const [rendered, setRendered] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.origin !== 'null') return;
      if (!isFromSandbox(event, iframeRef)) return;
      const data = event.data as { type?: unknown; slideId?: unknown };
      const { slideId } = data;
      if (data.type !== SandboxMessageType.Ready) return;
      if (typeof slideId !== 'string') return;
      setRendered((previous) =>
        previous.has(slideId) ? previous : new Set(previous).add(slideId),
      );
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [iframeRef]);
  return rendered;
}

/**
 * Downloads the current slide as a PNG, drawn by the sandbox, once the
 * slide has rendered.
 */
export function DeckExportButton({
  iframeRef,
  slideId,
  position,
  title,
}: DeckExportButtonProps) {
  const { t } = useTranslation('artifacts');
  const [pending, setPending] = useState<ExportRequest | null>(null);
  const rendered = useRenderedSlides(iframeRef);

  useEffect(() => {
    if (!pending) return;
    const fail = () => {
      setPending(null);
      showError(t('deck.export.failed'));
    };
    const timer = setTimeout(fail, EXPORT_TIMEOUT_MS);
    const handler = (event: MessageEvent) => {
      if (event.origin !== 'null') return;
      if (!isFromSandbox(event, iframeRef)) return;
      const data = event.data as {
        type?: unknown;
        slideId?: unknown;
        dataUrl?: unknown;
      };
      if (data.type !== SandboxMessageType.ExportPngResult) return;
      if (data.slideId !== pending.slideId) return;
      if (!isPngDataUrl(data.dataUrl)) return fail();
      setPending(null);
      saveBlobAs(pngFromDataUrl(data.dataUrl), pending.fileName);
    };
    window.addEventListener('message', handler);
    postToSandbox(iframeRef.current, {
      type: SandboxMessageType.ExportPng,
      slideId: pending.slideId,
      pixelRatio: PNG_PIXEL_RATIO,
    });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('message', handler);
    };
  }, [pending, iframeRef, t]);

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={
        slideId === undefined || !rendered.has(slideId) || pending !== null
      }
      onClick={() =>
        slideId !== undefined &&
        setPending({
          slideId,
          fileName: `${safeTitle(title)} ${position}.png`,
        })
      }
      title={t('deck.export.pngHint')}
      data-testid="deck-export-png"
    >
      <Download className="mr-1 size-3.5" />
      {t('deck.export.png')}
    </Button>
  );
}
