import { Module } from '@nestjs/common';
import { DocumentExportPort } from './application/ports/document-export.port';
import { ExportHtmlDocumentUseCase } from './application/use-cases/export-html-document/export-html-document.use-case';
import { RenderLetterheadSampleUseCase } from './application/use-cases/render-letterhead-sample/render-letterhead-sample.use-case';
import { HtmlDocumentExportService } from './infrastructure/export/html-document-export.service';
import { PdfLetterheadCompositor } from './infrastructure/export/pdf-letterhead-compositor';

@Module({
  providers: [
    { provide: DocumentExportPort, useClass: HtmlDocumentExportService },
    PdfLetterheadCompositor,
    RenderLetterheadSampleUseCase,
    ExportHtmlDocumentUseCase,
  ],
  exports: [
    DocumentExportPort,
    RenderLetterheadSampleUseCase,
    ExportHtmlDocumentUseCase,
  ],
})
export class DocumentExportModule {}
