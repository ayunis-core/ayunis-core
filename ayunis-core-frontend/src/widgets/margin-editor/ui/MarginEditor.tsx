import { useEffect, useRef, useCallback, useState, useId } from 'react';
import { Input } from '@ayunis/ui/components/input';
import { Label } from '@ayunis/ui/components/label';
import { Button } from '@ayunis/ui/components/button';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '@ayunis/ui/lib/cn';
import type { PageMargins } from '@/shared/lib/letterhead-margins';

// pdfjs-dist setup with Vite-compatible worker import
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

/** A PDF source — either a user-selected File or a remote URL. */
export type PdfSource = File | string | null;

/** A one-click set of margins, e.g. a DIN 5008 letter layout. */
export interface MarginPreset {
  label: string;
  margins: PageMargins;
}

interface MarginEditorProps {
  /** File object (new upload) or URL string (existing PDF). */
  pdfSource: PdfSource;
  margins: PageMargins;
  onMarginsChange: (margins: PageMargins) => void;
  label: string;
  presets?: readonly MarginPreset[];
}

const CANVAS_MAX_WIDTH = 280;

// pdf.js leaves its promise pending when the worker never starts up or the
// PDF fetch stalls, so without a ceiling the preview stays blank forever.
const RENDER_TIMEOUT_MS = 15_000;

type PreviewStatus = 'loading' | 'ready' | 'error';

/** The outcome of one render attempt, tagged with the source it describes. */
type SettledPreview = {
  source: PdfSource;
  status: Exclude<PreviewStatus, 'loading'>;
};

/** Convert mm margins to canvas pixel offsets using actual PDF page dimensions. */
function marginsToCanvasPixels(
  margins: PageMargins,
  pdfWidthMm: number,
  pdfHeightMm: number,
  canvasWidth: number,
  canvasHeight: number,
): { top: number; right: number; bottom: number; left: number } {
  const scaleX = canvasWidth / pdfWidthMm;
  const scaleY = canvasHeight / pdfHeightMm;
  return {
    top: margins.top * scaleY,
    right: margins.right * scaleX,
    bottom: margins.bottom * scaleY,
    left: margins.left * scaleX,
  };
}

/** Draw the blue margin overlay on top of the rendered PDF page. */
function drawMarginOverlay(
  ctx: CanvasRenderingContext2D,
  margins: PageMargins,
  viewport: pdfjsLib.PageViewport,
  canvasWidth: number,
  canvasHeight: number,
): void {
  const pdfWidthMm = viewport.width * 0.352778;
  const pdfHeightMm = viewport.height * 0.352778;

  const px = marginsToCanvasPixels(
    margins,
    pdfWidthMm,
    pdfHeightMm,
    canvasWidth,
    canvasHeight,
  );

  const contentX = px.left;
  const contentY = px.top;
  const contentW = canvasWidth - px.left - px.right;
  const contentH = canvasHeight - px.top - px.bottom;

  ctx.fillStyle = 'rgba(59, 130, 246, 0.15)';
  ctx.fillRect(contentX, contentY, contentW, contentH);
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(contentX, contentY, contentW, contentH);
}

/** Returns true if the error is from a cancelled PDF.js render task. */
function isRenderCancelled(error: unknown): boolean {
  return error instanceof Error && error.message.includes('cancelled');
}

/** Load a PDF document from either a File or a URL. */
async function loadPdfDocument(
  source: File | string,
): Promise<pdfjsLib.PDFDocumentProxy> {
  if (source instanceof File) {
    const arrayBuffer = await source.arrayBuffer();
    return pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  }
  return pdfjsLib.getDocument({ url: source, withCredentials: true }).promise;
}

/** Covers the canvas while the preview is loading or has failed. */
function PreviewOverlay({ status }: Readonly<{ status: PreviewStatus }>) {
  const { t } = useTranslation('admin-settings-letterheads');
  const isError = status === 'error';

  return (
    <div
      role="status"
      className={cn(
        'absolute inset-0 flex items-center justify-center gap-2 rounded border p-4 text-sm',
        isError
          ? 'border-destructive/50 bg-destructive/10 text-destructive'
          : 'bg-muted/50 text-muted-foreground',
      )}
    >
      {isError ? (
        <AlertCircle className="h-4 w-4 shrink-0" />
      ) : (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
      )}
      <span>
        {t(
          isError
            ? 'letterheads.createDialog.pdfPreviewError'
            : 'letterheads.createDialog.pdfPreviewLoading',
        )}
      </span>
    </div>
  );
}

export function MarginEditor({
  pdfSource,
  margins,
  onMarginsChange,
  label,
  presets,
}: Readonly<MarginEditorProps>) {
  const { t } = useTranslation('admin-settings-letterheads');
  const fieldIdPrefix = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfPageRef = useRef<pdfjsLib.PDFPageProxy | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const [settled, setSettled] = useState<SettledPreview | null>(null);

  // Derived, not stored: anything the current source has not settled yet is
  // by definition still loading. This is what makes a late settle from a
  // superseded load harmless — it is filed under the old source and ignored
  // — and it keeps a margin edit (same source) from flickering to loading.
  const status: PreviewStatus =
    settled?.source === pdfSource ? settled.status : 'loading';

  /** Render PDF preview onto the canvas. Throws on corrupt PDFs.
   *  @param isCurrent — returns false if this load has been superseded by a
   *  new file/render cycle, preventing stale writes to shared refs.
   */
  const renderPreview = useCallback(
    async (isCurrent: () => boolean) => {
      if (!pdfSource) return;

      const canvas = canvasRef.current;
      if (!canvas) throw new Error('Preview canvas is not mounted');

      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Preview canvas has no 2D context');

      // Load the PDF page if not cached
      if (!pdfPageRef.current) {
        // Drop the previous document's pixels before loading a new one. The
        // overlays are translucent, so a slow load or a failure would
        // otherwise leave the old letterhead on screen under them — a
        // preview that no longer matches pdfSource. Only on a document
        // change; a margin edit repaints a cached page and must not flash.
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const pdf = await loadPdfDocument(pdfSource);

        // After every await, check whether a newer load has started
        if (!isCurrent()) {
          void pdf.destroy();
          return;
        }

        pdfDocRef.current = pdf;
        const page = await pdf.getPage(1);

        if (!isCurrent()) return;

        pdfPageRef.current = page;
      }

      const page = pdfPageRef.current;
      const viewport = page.getViewport({ scale: 1 });

      // Scale to fit CANVAS_MAX_WIDTH
      const scale = CANVAS_MAX_WIDTH / viewport.width;
      const scaledViewport = page.getViewport({ scale });

      canvas.width = scaledViewport.width;
      canvas.height = scaledViewport.height;

      // Cancel any in-progress render before starting a new one
      renderTaskRef.current?.cancel();

      const renderTask = page.render({
        canvasContext: ctx,
        viewport: scaledViewport,
        canvas,
      });
      renderTaskRef.current = renderTask;

      await renderTask.promise;

      drawMarginOverlay(ctx, margins, viewport, canvas.width, canvas.height);
    },
    [pdfSource, margins],
  );

  // Clear cached page and destroy PDF document when source changes
  useEffect(() => {
    pdfPageRef.current = null;
    const previousDoc = pdfDocRef.current;
    pdfDocRef.current = null;

    return () => {
      void previousDoc?.destroy();
    };
  }, [pdfSource]);

  // Destroy PDF document on unmount
  useEffect(() => {
    return () => {
      renderTaskRef.current?.cancel();
      void pdfDocRef.current?.destroy();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const isCurrent = () => !cancelled;
    const settle = (next: SettledPreview['status']) => {
      if (!cancelled) setSettled({ source: pdfSource, status: next });
    };
    const timer = setTimeout(() => settle('error'), RENDER_TIMEOUT_MS);

    renderPreview(isCurrent)
      .then(() => settle('ready'))
      .catch((error: unknown) => {
        if (isRenderCancelled(error)) return;
        settle('error');
      })
      .finally(() => clearTimeout(timer));

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [renderPreview, pdfSource]);

  const handleChange = (field: keyof PageMargins, value: string) => {
    const num = Math.max(0, Number(value) || 0);
    onMarginsChange({ ...margins, [field]: num });
  };

  const hasPdfSource = pdfSource !== null;

  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium">{label}</Label>
      <div className="flex gap-4">
        {hasPdfSource && (
          <div className="relative shrink-0">
            {/* Stays mounted in every state: unmounting it drops the ref a
                retry after an error needs to draw into. */}
            <canvas
              ref={canvasRef}
              className="rounded border"
              style={{ maxWidth: CANVAS_MAX_WIDTH }}
            />
            {status !== 'ready' && <PreviewOverlay status={status} />}
          </div>
        )}
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {(['top', 'bottom', 'left', 'right'] as const).map((field) => (
              <div key={field} className="space-y-1">
                <Label
                  htmlFor={`${fieldIdPrefix}-${field}`}
                  className="text-xs text-muted-foreground"
                >
                  {t(`letterheads.createDialog.${field}`)}
                </Label>
                <Input
                  id={`${fieldIdPrefix}-${field}`}
                  type="number"
                  min={0}
                  value={margins[field]}
                  onChange={(e) => handleChange(field, e.target.value)}
                  className="h-8"
                />
              </div>
            ))}
          </div>
          {presets && presets.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {presets.map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => onMarginsChange(preset.margins)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
