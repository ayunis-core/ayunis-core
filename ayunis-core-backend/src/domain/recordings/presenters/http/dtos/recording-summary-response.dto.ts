import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { RecordingSummaryFailure } from 'src/domain/recordings/domain/recording-summary-failure.enum';
import { RecordingSpeakerDto } from './recording-speaker-response.dto';

export enum RecordingSummaryState {
  SUMMARIZING = 'summarizing',
  READY = 'ready',
  FAILED = 'failed',
}

/** Where one set of a recording's minutes is; its text is read separately. */
export class RecordingSummaryStateDto {
  @ApiProperty({
    type: 'string',
    format: 'uuid',
    description: 'Identifies the set of minutes in the summary routes',
  })
  id: UUID;

  @ApiProperty({
    description:
      'Generated from the built-in template, which is shown under its name in the user’s language',
  })
  builtInTemplate: boolean;

  @ApiPropertyOptional({
    type: 'string',
    format: 'uuid',
    description:
      'The template the minutes were generated from; absent for the built-in template and once the template is deleted',
  })
  templateId?: UUID;

  @ApiPropertyOptional({
    description:
      'The name the template had when the minutes were requested; absent for the built-in template',
    example: 'Ratsprotokoll',
  })
  templateName?: string;

  @ApiProperty({
    enum: RecordingSummaryState,
    enumName: 'RecordingSummaryState',
  })
  status: RecordingSummaryState;

  @ApiPropertyOptional({
    enum: RecordingSummaryFailure,
    enumName: 'RecordingSummaryFailure',
    description: 'Why the summary failed; only when the status is failed',
  })
  failureCode?: RecordingSummaryFailure;

  @ApiPropertyOptional({
    description:
      'The model that generated the summary; only when the status is ready',
    example: 'Mistral Large (Mistral)',
  })
  modelName?: string;

  @ApiPropertyOptional({
    type: 'string',
    format: 'date-time',
    description:
      'When the summary was generated; only when the status is ready',
  })
  generatedAt?: Date;
}

export class RecordingSummaryResponseDto {
  @ApiProperty({
    description: 'The summary in Markdown',
    example: '## Thema\n\nHaushalt 2027',
  })
  content: string;

  @ApiProperty({
    type: [RecordingSpeakerDto],
    description:
      'Every labelled speaker of the transcript, by number, with its name, if any',
  })
  speakers: RecordingSpeakerDto[];
}
