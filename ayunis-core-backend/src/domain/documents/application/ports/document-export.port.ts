import type { DocumentTypography } from 'src/domain/documents/domain/value-objects/document-typography';
import type { LetterheadConfig } from 'src/domain/documents/domain/value-objects/letterhead-config';

export abstract class DocumentExportPort {
  abstract exportToDocx(
    html: string,
    letterhead?: LetterheadConfig,
    typography?: DocumentTypography,
  ): Promise<Buffer>;
  abstract exportToPdf(
    html: string,
    letterhead?: LetterheadConfig,
    typography?: DocumentTypography,
    continuationPageHtml?: string,
  ): Promise<Buffer>;
}
