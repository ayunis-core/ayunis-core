import { Module } from '@nestjs/common';
import { DocumentDefaultsRepository } from 'src/domain/documents/application/ports/document-defaults.repository.port';
import { DocumentExportPort } from './application/ports/document-export.port';
import { ExportDocumentUseCase } from './application/use-cases/export-document/export-document.use-case';
import { GetDocumentDefaultsUseCase } from './application/use-cases/get-document-defaults/get-document-defaults.use-case';
import { UpdateDocumentDefaultsUseCase } from './application/use-cases/update-document-defaults/update-document-defaults.use-case';
import { HtmlDocumentExportService } from 'src/domain/documents/infrastructure/adapters/export/html-document-export.service';
import { PdfLetterheadCompositor } from 'src/domain/documents/infrastructure/adapters/export/pdf-letterhead-compositor';
import { LocalDocumentDefaultsRepository } from './infrastructure/persistence/local/local-document-defaults.repository';
import { LocalDocumentDefaultsRepositoryModule } from './infrastructure/persistence/local/local-document-defaults-repository.module';
import { DocumentDefaultsController } from './presenters/http/document-defaults.controller';

@Module({
  imports: [LocalDocumentDefaultsRepositoryModule],
  controllers: [DocumentDefaultsController],
  providers: [
    {
      provide: DocumentDefaultsRepository,
      useExisting: LocalDocumentDefaultsRepository,
    },
    { provide: DocumentExportPort, useClass: HtmlDocumentExportService },
    PdfLetterheadCompositor,
    GetDocumentDefaultsUseCase,
    UpdateDocumentDefaultsUseCase,
    ExportDocumentUseCase,
  ],
  exports: [ExportDocumentUseCase],
})
export class DocumentsModule {}
