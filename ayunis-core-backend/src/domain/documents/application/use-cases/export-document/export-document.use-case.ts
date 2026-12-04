import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedDocumentError } from 'src/domain/documents/application/documents.errors';
import { DocumentExportPort } from 'src/domain/documents/application/ports/document-export.port';
import { GetDocumentDefaultsUseCase } from 'src/domain/documents/application/use-cases/get-document-defaults/get-document-defaults.use-case';
import type { DocumentTypography } from 'src/domain/documents/domain/value-objects/document-typography';
import { ExportDocumentCommand } from './export-document.command';

/** HTML as a Word or PDF document in the organization's typography. */
@Injectable()
export class ExportDocumentUseCase {
  private readonly logger = new Logger(ExportDocumentUseCase.name);

  constructor(
    private readonly documentExport: DocumentExportPort,
    private readonly getDocumentDefaults: GetDocumentDefaultsUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedDocumentError)
  async execute(command: ExportDocumentCommand): Promise<Buffer> {
    const { html, format, letterhead, continuationPageHtml } = command;
    this.logger.log(
      { format, withLetterhead: letterhead !== undefined },
      'Exporting document',
    );
    const typography = await this.resolveTypography(command.typographyOverride);
    return format === 'docx'
      ? this.documentExport.exportToDocx(html, letterhead, typography)
      : this.documentExport.exportToPdf(
          html,
          letterhead,
          typography,
          continuationPageHtml,
        );
  }

  private async resolveTypography(
    override?: Partial<DocumentTypography>,
  ): Promise<DocumentTypography> {
    const defaults = await this.getDocumentDefaults.execute();
    return {
      fontFamily: override?.fontFamily ?? defaults.fontFamily,
      fontSizePt: override?.fontSizePt ?? defaults.fontSizePt,
    };
  }
}
