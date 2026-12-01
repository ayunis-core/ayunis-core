import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export const RECORDING_SUMMARY_MAX_LENGTH = 100_000;

export class EditRecordingSummaryDto {
  @ApiProperty({
    description: 'The edited summary in Markdown',
    example: '## Thema\n\nHaushalt 2027',
    maxLength: RECORDING_SUMMARY_MAX_LENGTH,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(RECORDING_SUMMARY_MAX_LENGTH)
  content: string;
}
