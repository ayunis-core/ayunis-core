import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import type { UUID } from 'crypto';
import { IsIdForOwnerType } from 'src/common/validators/is-id-for-owner-type.validator';
import { SkillOwnerType } from './skill-owner.dto';

export class InstallSkillFromMarketplaceDto {
  @ApiProperty({
    description: 'The unique identifier (slug) of the marketplace skill',
    example: 'meeting-summarizer',
  })
  @IsString()
  @IsNotEmpty()
  identifier: string;

  @ApiPropertyOptional({
    enum: SkillOwnerType,
    description:
      'Who receives the skill (defaults to personal); other owners take the right to create skills for them',
  })
  @IsOptional()
  @IsEnum(SkillOwnerType)
  ownerType?: SkillOwnerType;

  @ApiPropertyOptional({ type: 'string', format: 'uuid' })
  @IsIdForOwnerType(SkillOwnerType.WORKSPACE)
  workspaceId?: UUID;

  @ApiPropertyOptional({ type: 'string', format: 'uuid' })
  @IsIdForOwnerType(SkillOwnerType.TEAM)
  teamId?: UUID;
}
