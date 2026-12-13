import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import {
  SETTABLE_FEATURE_FLAGS,
  type SettableFeatureFlag,
} from 'src/iam/feature-flags/domain/settable-feature-flag';

export class FeatureFlagParamsDto {
  @ApiProperty({
    enum: SETTABLE_FEATURE_FLAGS,
    enumName: 'SettableFeatureFlag',
    description: 'A feature flag super admins can set',
  })
  @IsIn(SETTABLE_FEATURE_FLAGS)
  flag: SettableFeatureFlag;
}
