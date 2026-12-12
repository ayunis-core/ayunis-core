import type { UUID } from 'crypto';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';

/** A flag without a row is not set for the org, which then inherits. */
@Entity({ name: 'org_feature_flags' })
export class OrgFeatureFlagRecord {
  @PrimaryColumn('varchar')
  orgId: UUID;

  @ManyToOne(() => OrgRecord, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orgId' })
  org: OrgRecord;

  @PrimaryColumn('varchar')
  flag: SettableFeatureFlag;

  @Column('boolean')
  enabled: boolean;
}
