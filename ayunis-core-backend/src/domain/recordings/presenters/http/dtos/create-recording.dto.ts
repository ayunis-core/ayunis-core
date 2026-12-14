import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Length, Matches, ValidateIf } from 'class-validator';
import { RecordingOwnerDto } from './recording-owner.dto';

export class CreateRecordingDto extends RecordingOwnerDto {
  @ApiPropertyOptional({
    description:
      'The name of the recording, not blank. Without one, it is named "Besprechung vom DD.MM.YYYY" after its creation date (Europe/Berlin)',
    example: 'Stadtratssitzung 12. November',
    minLength: 1,
    maxLength: 255,
  })
  // Only an omitted name gets the placeholder; null is refused like any other non-string.
  @ValidateIf((dto: CreateRecordingDto) => dto.name !== undefined)
  @IsString()
  @Length(1, 255)
  @Matches(/\S/, { message: 'name must not be blank' })
  name?: string;
}
