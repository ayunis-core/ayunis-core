import type { DocumentTypography } from 'src/domain/letterheads/domain/value-objects/document-typography';

export type HtmlDocumentFormat = 'docx' | 'pdf';

export class ExportHtmlDocumentCommand {
  constructor(
    /** Sanitized during export, like an artifact's content. */
    public readonly html: string,
    public readonly format: HtmlDocumentFormat,
    public readonly typography?: DocumentTypography,
  ) {}
}
