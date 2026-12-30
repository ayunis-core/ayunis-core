import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import type { UUID } from 'crypto';
import { BaseSkillDto } from './base-skill.dto';

export class UpdateSkillDto extends BaseSkillDto {
  @ApiPropertyOptional({
    description:
      'The remote environment the skill works with; the user must be allowed to use a newly chosen one. Omitted keeps the current one, null removes it.',
    type: 'string',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  requiredEnvironmentId?: UUID | null;
}
