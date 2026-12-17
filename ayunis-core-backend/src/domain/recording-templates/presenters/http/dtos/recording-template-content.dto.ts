import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length, Matches } from 'class-validator';

/** Name and instructions, with the limits of skills. */
export class RecordingTemplateContentDto {
  @ApiProperty({
    description:
      'No leading/trailing whitespace, no consecutive spaces, no control characters. Max 100 characters.',
    example: 'Ratsprotokoll',
    minLength: 1,
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  @Matches(/^\S.*\S$|^\S$/, {
    message: 'Name must not start or end with whitespace',
  })
  @Matches(/^(?!.* {2})/, {
    message: 'Name must not contain consecutive spaces',
  })
  @Matches(/^[^\p{Cc}]*$/u, {
    message: 'Name must not contain control characters',
  })
  name: string;

  @ApiProperty({
    description:
      'What the minutes contain and how they are written: sections, tone, length',
    example:
      'Write the minutes with the sections Agenda, Decisions and Votes, in formal language.',
  })
  @IsString()
  @IsNotEmpty()
  instructions: string;
}
