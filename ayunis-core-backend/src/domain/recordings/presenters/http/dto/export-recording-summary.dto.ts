import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import type { DocumentFormat } from 'src/domain/documents/application/use-cases/export-document/export-document.command';

const FORMATS: DocumentFormat[] = ['docx', 'pdf'];

export class ExportRecordingSummaryQueryDto {
  @ApiProperty({
    description: 'The document format',
    enum: FORMATS,
    enumName: 'RecordingSummaryExportFormat',
    example: 'docx',
  })
  @IsIn(FORMATS)
  format: DocumentFormat;
}
