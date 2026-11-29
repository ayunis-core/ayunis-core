import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { RELEASE_KEYNOTE_KEY_PATTERN } from 'src/domain/release-keynotes/release-keynotes.constants';

export class ReleaseKeynoteParamsDto {
  @ApiProperty({
    description: 'The stable key of a keynote in the frontend registry',
    example: '2026-12-routines',
    pattern: RELEASE_KEYNOTE_KEY_PATTERN.source,
  })
  @Matches(RELEASE_KEYNOTE_KEY_PATTERN)
  key: string;
}
