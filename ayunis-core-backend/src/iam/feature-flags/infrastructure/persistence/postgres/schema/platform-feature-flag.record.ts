import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';

/** A flag without a row is not set for the platform. */
@Entity({ name: 'platform_feature_flags' })
export class PlatformFeatureFlagRecord {
  @PrimaryColumn('varchar')
  flag: SettableFeatureFlag;

  @Column('boolean')
  enabled: boolean;
}
