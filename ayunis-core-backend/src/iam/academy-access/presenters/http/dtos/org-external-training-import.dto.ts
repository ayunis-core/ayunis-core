import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsObject,
  IsString,
  ValidateNested,
} from 'class-validator';
import { ExternalTrainingImportOutcome } from 'src/iam/academy-access/application/use-cases/import-org-external-training/import-org-external-training.use-case';

export const EXTERNAL_TRAINING_IMPORT_MAX_ROWS = 1000;

export class ExternalTrainingImportRowDto {
  // No length limits on a row: what a row holds is reported for that row, and
  // the request body limit bounds the whole file.
  @ApiProperty({
    type: 'string',
    description:
      "The member's email address. Text that belongs to no member is reported for that row, not for the request.",
  })
  @IsString()
  email: string;

  @ApiProperty({
    type: 'string',
    description:
      'Calendar day (UTC, `YYYY-MM-DD`) the member completed the external training. Text that is not such a day is reported for that row, not for the request.',
  })
  @IsString()
  completedOn: string;
}

export class ImportOrgExternalTrainingDto {
  @ApiProperty({ type: [ExternalTrainingImportRowDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(EXTERNAL_TRAINING_IMPORT_MAX_ROWS)
  // Nested validation finds nothing to check on an array given as a row.
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ExternalTrainingImportRowDto)
  rows: ExternalTrainingImportRowDto[];
}

export class ExternalTrainingImportResultDto {
  @ApiProperty({ type: 'string', description: 'The email as given in the row' })
  email: string;

  @ApiProperty({
    enum: ExternalTrainingImportOutcome,
    enumName: 'ExternalTrainingImportOutcome',
  })
  outcome: ExternalTrainingImportOutcome;
}

export class ImportOrgExternalTrainingResponseDto {
  @ApiProperty({
    type: [ExternalTrainingImportResultDto],
    description: 'One result per row, in the order of the request',
  })
  results: ExternalTrainingImportResultDto[];
}
