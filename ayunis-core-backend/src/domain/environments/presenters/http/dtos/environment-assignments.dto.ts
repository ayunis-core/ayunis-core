import { ApiProperty } from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { ArrayMaxSize, IsArray, IsBoolean, IsUUID } from 'class-validator';

export class EnvironmentAssignmentsDto {
  @ApiProperty({
    description: 'Everyone in the organization may use the environment.',
  })
  @IsBoolean()
  organization: boolean;

  @ApiProperty({
    description: 'Teams whose members may use the environment.',
    type: [String],
    format: 'uuid',
  })
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('all', { each: true })
  teamIds: UUID[];
}
