import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsString,
  Length,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { RECORDING_SPEAKER_NAME_MAX_LENGTH } from 'src/domain/recordings/application/models/recording-speaker.model';

export class RenameRecordingSpeakerDto {
  @ApiProperty({
    description: 'The label of the speaker, as in the transcript turns',
    example: 'speaker_0',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  label: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'The new name, trimmed; null clears it, so the speaker shows as "Speaker N" again',
    example: 'Daniel Benner',
    minLength: 1,
    maxLength: RECORDING_SPEAKER_NAME_MAX_LENGTH,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf((dto: RenameRecordingSpeakerDto) => dto.name !== null)
  @IsString()
  @Length(1, RECORDING_SPEAKER_NAME_MAX_LENGTH)
  name: string | null;
}
