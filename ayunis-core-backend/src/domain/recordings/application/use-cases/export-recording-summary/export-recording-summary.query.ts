import type { UUID } from 'crypto';
import type { DocumentFormat } from 'src/domain/documents/application/use-cases/export-document/export-document.command';

export class ExportRecordingSummaryQuery {
  constructor(
    public readonly recordingId: UUID,
    public readonly summaryId: UUID,
    public readonly format: DocumentFormat,
  ) {}
}
