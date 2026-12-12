import type { UUID } from 'crypto';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { CreditRateRecord } from './credit-rate.record';

@Entity({ name: 'org_credit_rates' })
export class OrgCreditRateRecord {
  @PrimaryColumn('varchar')
  orgId: UUID;

  @ManyToOne(() => OrgRecord, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orgId' })
  org: OrgRecord;

  @Column('varchar')
  creditRateId: UUID;

  // RESTRICT: a credit rate cannot be deleted while an org has it.
  @ManyToOne(() => CreditRateRecord, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'creditRateId' })
  creditRate: CreditRateRecord;
}
