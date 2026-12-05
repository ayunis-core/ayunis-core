import type { DocumentTypography } from 'src/domain/documents/domain/value-objects/document-typography';
import type { LetterheadConfig } from 'src/domain/documents/domain/value-objects/letterhead-config';

export type DocumentFormat = 'docx' | 'pdf';

export class ExportDocumentCommand {
  /** Sanitized during export. */
  readonly html: string;
  readonly format: DocumentFormat;
  readonly letterhead?: LetterheadConfig;
  /** Fields left null or undefined fall back to the organization defaults. */
  readonly typographyOverride?: Partial<DocumentTypography>;
  /** PDF only: rendered after a page break, on the continuation page. */
  readonly continuationPageHtml?: string;

  constructor(params: {
    html: string;
    format: DocumentFormat;
    letterhead?: LetterheadConfig;
    typographyOverride?: Partial<DocumentTypography>;
    continuationPageHtml?: string;
  }) {
    this.html = params.html;
    this.format = params.format;
    this.letterhead = params.letterhead;
    this.typographyOverride = params.typographyOverride;
    this.continuationPageHtml = params.continuationPageHtml;
  }
}
