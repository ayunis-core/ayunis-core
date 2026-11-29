import { ApiProperty } from '@nestjs/swagger';

export class ReleaseKeynoteStateResponseDto {
  @ApiProperty({
    description:
      'When the current user was created; keynotes published before are not shown to them',
    format: 'date-time',
  })
  joinedAt: string;

  @ApiProperty({
    type: [String],
    description: 'Keys of the keynotes the current user has seen or skipped',
  })
  seenKeys: string[];
}
