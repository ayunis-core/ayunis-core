import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import type { HtmlDocumentFormat } from 'src/domain/artifacts/application/use-cases/export-html-document/export-html-document.command';

const FORMATS: HtmlDocumentFormat[] = ['docx', 'pdf'];

export class ExportRecordingSummaryQueryDto {
  @ApiProperty({
    description: 'The document format',
    enum: FORMATS,
    enumName: 'RecordingSummaryExportFormat',
    example: 'docx',
  })
  @IsIn(FORMATS)
  format: HtmlDocumentFormat;
}
