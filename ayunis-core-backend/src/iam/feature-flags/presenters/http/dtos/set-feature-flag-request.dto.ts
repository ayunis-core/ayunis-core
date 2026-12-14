import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, ValidateIf } from 'class-validator';

export class SetFeatureFlagRequestDto {
  @ApiProperty({
    type: Boolean,
    nullable: true,
    description: 'On, Off, or `null` for Default: the setting is removed.',
  })
  // Required: only an explicit null removes the setting.
  @ValidateIf((dto: SetFeatureFlagRequestDto) => dto.enabled !== null)
  @IsBoolean()
  enabled: boolean | null;
}
