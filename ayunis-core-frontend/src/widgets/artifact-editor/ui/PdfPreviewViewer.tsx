import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import { artifactsControllerExport } from '@ayunis/api-client';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { usePdfDocument, usePdfPageCanvas } from '@/shared/lib/pdf-preview';

interface PdfPreviewViewerProps {
  readonly artifactId: string;
  readonly versionNumber: number;
}

export default function PdfPreviewViewer({
  artifactId,
  versionNumber,
}: PdfPreviewViewerProps) {
  const { t } = useTranslation('artifacts');
  const load = useCallback(
    (signal: AbortSignal) =>
      artifactsControllerExport(
        artifactId,
        { format: 'pdf', versionNumber },
        signal,
      ),
    [artifactId, versionNumber],
  );
  const { pdf, failed } = usePdfDocument(load);

  if (failed) return <p role="alert">{t('preview.failed')}</p>;
  if (!pdf) return <p role="status">{t('preview.loading')}</p>;
  return <PdfPreviewPages pdf={pdf} />;
}

function PdfPreviewPages({ pdf }: Readonly<{ pdf: PDFDocumentProxy }>) {
  const { t } = useTranslation('artifacts');
  const [page, setPage] = useState(1);
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <PdfPreviewPage key={page} pdf={pdf} page={page} />
      <PaginationControls
        currentPage={page}
        totalPages={pdf.numPages}
        labels={{
          navigation: t('preview.pageCount', { page, total: pdf.numPages }),
          previous: t('preview.previousPage'),
          next: t('preview.nextPage'),
        }}
        onPageChange={setPage}
      />
    </div>
  );
}

function PdfPreviewPage({
  pdf,
  page,
}: Readonly<{ pdf: PDFDocumentProxy; page: number }>) {
  const { t } = useTranslation('artifacts');
  const { canvasRef, status } = usePdfPageCanvas(pdf, page);

  return (
    <div
      className="bg-muted min-h-32 overflow-auto rounded border"
      aria-busy={status === 'loading'}
    >
      {status === 'loading' && (
        <p className="p-4" role="status">
          {t('preview.loading')}
        </p>
      )}
      {status === 'error' && (
        <p className="p-4" role="alert">
          {t('preview.failed')}
        </p>
      )}
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={t('preview.pageCount', { page, total: pdf.numPages })}
        className="h-auto w-full"
        hidden={status !== 'ready'}
        data-testid="artifact-pdf-preview-page"
      />
    </div>
  );
}
