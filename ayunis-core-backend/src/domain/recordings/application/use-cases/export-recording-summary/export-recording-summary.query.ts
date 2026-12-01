import type { UUID } from 'crypto';
import type { HtmlDocumentFormat } from 'src/domain/artifacts/application/use-cases/export-html-document/export-html-document.command';

export class ExportRecordingSummaryQuery {
  constructor(
    public readonly recordingId: UUID,
    public readonly format: HtmlDocumentFormat,
  ) {}
}
