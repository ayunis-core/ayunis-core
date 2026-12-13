import { UUID } from 'crypto';
import { BaseRecord } from 'src/common/db/base-record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { Entity, Column, Index, ManyToOne } from 'typeorm';

const decimalTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) =>
    value === null || value === undefined ? null : Number(value),
};

@Entity({ name: 'trials' })
export class TrialRecord extends BaseRecord {
  @ManyToOne(() => OrgRecord, { onDelete: 'CASCADE' })
  org: OrgRecord;

  @Column()
  @Index()
  orgId: UUID;

  @Column({
    type: 'decimal',
    precision: 16,
    scale: 2,
    transformer: decimalTransformer,
  })
  creditAllowance: number;

  @Column()
  countingSince: Date;
}
