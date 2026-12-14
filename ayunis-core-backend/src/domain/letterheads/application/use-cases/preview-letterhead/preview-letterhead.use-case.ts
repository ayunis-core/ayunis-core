import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'node:crypto';
import { buffer } from 'node:stream/consumers';
import { ExportDocumentCommand } from 'src/domain/documents/application/use-cases/export-document/export-document.command';
import { ExportDocumentUseCase } from 'src/domain/documents/application/use-cases/export-document/export-document.use-case';
import type { DocumentTypography } from 'src/domain/documents/domain/value-objects/document-typography';
import { LetterheadInvalidPdfError } from 'src/domain/letterheads/application/letterheads.errors';
import {
  letterheadSampleHtml,
  type LetterheadSampleLanguage,
} from 'src/domain/letterheads/application/models/letterhead-sample.model';
import { LetterheadPdfService } from 'src/domain/letterheads/application/services/letterhead-pdf.service';
import { FindLetterheadQuery } from 'src/domain/letterheads/application/use-cases/find-letterhead/find-letterhead.query';
import { FindLetterheadUseCase } from 'src/domain/letterheads/application/use-cases/find-letterhead/find-letterhead.use-case';
import type { Letterhead } from 'src/domain/letterheads/domain/letterhead.entity';
import type { PageMargins } from 'src/domain/letterheads/domain/value-objects/page-margins';
import { DownloadObjectCommand } from 'src/domain/storage/application/use-cases/download-object/download-object.command';
import { DownloadObjectUseCase } from 'src/domain/storage/application/use-cases/download-object/download-object.use-case';

interface PreviewLetterheadCommand extends Partial<DocumentTypography> {
  letterheadId?: UUID;
  firstPagePdf?: Buffer;
  continuationPagePdf?: Buffer;
  removeContinuationPage?: boolean;
  firstPageMargins: PageMargins;
  continuationPageMargins: PageMargins;
  language: LetterheadSampleLanguage;
}

@Injectable()
export class PreviewLetterheadUseCase {
  private readonly logger = new Logger(PreviewLetterheadUseCase.name);

  constructor(
    private readonly findLetterhead: FindLetterheadUseCase,
    private readonly downloadObject: DownloadObjectUseCase,
    private readonly pdfs: LetterheadPdfService,
    private readonly exportDocument: ExportDocumentUseCase,
  ) {}

  async execute(command: PreviewLetterheadCommand): Promise<Buffer> {
    this.logger.log(
      { letterheadId: command.letterheadId },
      'Previewing letterhead',
    );
    const saved = command.letterheadId
      ? await this.findLetterhead.execute(
          new FindLetterheadQuery({
            letterheadId: command.letterheadId,
          }),
        )
      : undefined;
    const pdfs = await this.resolvePdfs(command, saved);
    return this.exportDocument.execute(
      new ExportDocumentCommand({
        ...letterheadSampleHtml(command.language),
        format: 'pdf',
        letterhead: {
          ...pdfs,
          firstPageMargins: command.firstPageMargins,
          continuationPageMargins: command.continuationPageMargins,
        },
        typographyOverride: {
          fontFamily:
            command.fontFamily === undefined
              ? saved?.fontFamily
              : command.fontFamily,
          fontSizePt:
            command.fontSizePt === undefined
              ? saved?.fontSizePt
              : command.fontSizePt,
        },
      }),
    );
  }

  private async resolvePdfs(
    command: PreviewLetterheadCommand,
    saved?: Letterhead,
  ) {
    const [firstPagePdf, continuationPagePdf] = await Promise.all([
      this.resolvePdf(
        command.firstPagePdf,
        saved?.firstPageStoragePath,
        'first page',
      ),
      this.resolvePdf(
        command.continuationPagePdf,
        command.removeContinuationPage
          ? null
          : saved?.continuationPageStoragePath,
        'continuation page',
      ),
    ]);
    if (!firstPagePdf) {
      throw new LetterheadInvalidPdfError('First page PDF is required');
    }

    return { firstPagePdf, continuationPagePdf };
  }

  private async resolvePdf(
    selected: Buffer | undefined,
    storagePath: string | null | undefined,
    label: string,
  ): Promise<Buffer | undefined> {
    if (selected) {
      await this.pdfs.validateSinglePagePdf(selected, label);
      return selected;
    }
    if (storagePath) {
      return buffer(
        await this.downloadObject.execute(
          new DownloadObjectCommand(storagePath),
        ),
      );
    }
    return undefined;
  }
}
