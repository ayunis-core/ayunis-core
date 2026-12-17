import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum SourceCitationRecordingPosition {
  TRANSCRIPT = 'transcript',
  SUMMARY = 'summary',
}

export class SourceCitationChunkResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ description: 'Exact extracted chunk text shown to the model' })
  content: string;

  @ApiProperty({ type: Number, nullable: true })
  startLine: number | null;

  @ApiProperty({ type: Number, nullable: true })
  endLine: number | null;
}

export class SourceCitationSourceResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  url: string | null;
}

export class SourceCitationRecordingSpeakerResponseDto {
  @ApiProperty({ description: 'Numbered as in the transcript', example: 2 })
  number: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The name a manager gave the speaker; null shows "Speaker N"',
    example: 'Daniel Benner',
  })
  name: string | null;
}

export class SourceCitationRecordingSummaryResponseDto {
  @ApiProperty({
    description:
      'Generated from the built-in template, which is shown under its name in the user’s language',
  })
  builtInTemplate: boolean;

  @ApiPropertyOptional({
    description:
      'The name the template had when the minutes were requested; absent for the built-in template',
    example: 'Ratsprotokoll',
  })
  templateName?: string;
}

export class SourceCitationRecordingResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, format: 'date-time' })
  uploadedAt: Date;

  @ApiProperty({
    enum: SourceCitationRecordingPosition,
    enumName: 'SourceCitationRecordingPosition',
    description: 'Whether the chunk is part of the transcript or the summary',
  })
  position: SourceCitationRecordingPosition;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Start of the transcript chunk, in seconds',
  })
  start: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'End of the transcript chunk, in seconds',
  })
  end: number | null;

  @ApiProperty({
    type: [Number],
    description:
      'Speakers of the transcript chunk, numbered as in the transcript',
  })
  speakerNumbers: number[];

  @ApiProperty({
    type: [SourceCitationRecordingSpeakerResponseDto],
    description:
      'Speakers of the transcript chunk with their names, as the chunk content names them',
  })
  speakers: SourceCitationRecordingSpeakerResponseDto[];

  @ApiProperty({
    type: SourceCitationRecordingSummaryResponseDto,
    nullable: true,
    description:
      'The set of minutes a summary chunk is part of; null for a transcript chunk',
  })
  summary: SourceCitationRecordingSummaryResponseDto | null;
}

export class SourceCitationResponseDto {
  @ApiProperty({ type: SourceCitationChunkResponseDto })
  chunk: SourceCitationChunkResponseDto;

  @ApiProperty({ type: SourceCitationSourceResponseDto })
  source: SourceCitationSourceResponseDto;

  @ApiProperty({
    type: SourceCitationRecordingResponseDto,
    nullable: true,
    description: 'The recording whose transcript or summary is cited',
  })
  recording: SourceCitationRecordingResponseDto | null;
}
