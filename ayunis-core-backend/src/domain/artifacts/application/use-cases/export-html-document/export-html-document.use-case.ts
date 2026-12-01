import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedArtifactError } from 'src/domain/artifacts/application/artifacts.errors';
import { DocumentExportPort } from 'src/domain/artifacts/application/ports/document-export.port';
import { ExportHtmlDocumentCommand } from './export-html-document.command';

/** HTML from another module as a Word or PDF document, without letterhead. */
@Injectable()
export class ExportHtmlDocumentUseCase {
  private readonly logger = new Logger(ExportHtmlDocumentUseCase.name);

  constructor(private readonly documentExport: DocumentExportPort) {}

  @HandleUnexpectedErrors(UnexpectedArtifactError)
  async execute(command: ExportHtmlDocumentCommand): Promise<Buffer> {
    const { html, format, typography } = command;
    this.logger.log({ format }, 'Exporting HTML document');
    return format === 'docx'
      ? this.documentExport.exportToDocx(html, undefined, typography)
      : this.documentExport.exportToPdf(html, undefined, typography);
  }
}
