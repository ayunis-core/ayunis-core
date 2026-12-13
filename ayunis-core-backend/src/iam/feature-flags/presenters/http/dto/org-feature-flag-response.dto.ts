import { ApiProperty } from '@nestjs/swagger';
import {
  SETTABLE_FEATURE_FLAGS,
  type SettableFeatureFlag,
} from 'src/iam/feature-flags/domain/settable-feature-flag';
import { FeatureFlagSource } from 'src/iam/feature-flags/domain/value-objects/feature-flag-source.enum';

export class OrgFeatureFlagResponseDto {
  @ApiProperty({
    enum: SETTABLE_FEATURE_FLAGS,
    enumName: 'SettableFeatureFlag',
  })
  flag: SettableFeatureFlag;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description:
      "The flag's server config, `null` when not set. When set, it wins over every saved setting and the flag can't be set here.",
  })
  serverSetting: boolean | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description: 'The platform setting, `null` for Default.',
  })
  platformSetting: boolean | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description: "The org's own setting, `null` for Inherit.",
  })
  orgSetting: boolean | null;

  @ApiProperty({ description: 'Whether the flag is on for the org.' })
  enabled: boolean;

  @ApiProperty({
    enum: FeatureFlagSource,
    enumName: 'FeatureFlagSource',
    description: 'The level that decided `enabled`.',
  })
  source: FeatureFlagSource;
}
