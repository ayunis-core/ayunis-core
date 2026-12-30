import type { UUID } from 'crypto';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { BaseRecord } from 'src/common/db/base-record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/persistence/local/schema/org.record';
import type { EnvironmentManifestSnapshot } from 'src/domain/environments/domain/environment.entity';
import { EnvironmentAssignmentRecord } from './environment-assignment.record';

@Entity({ name: 'environments' })
@Index(['orgId', 'name'], { unique: true })
export class EnvironmentRecord extends BaseRecord {
  @Column({ name: 'org_id' })
  orgId: UUID;

  @ManyToOne(() => OrgRecord, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'org_id' })
  org: OrgRecord;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'text', nullable: true })
  instructions: string | null;

  @Index({ unique: true, where: '"setup_token_hash" IS NOT NULL' })
  @Column({ name: 'setup_token_hash', type: 'varchar', nullable: true })
  setupTokenHash: string | null;

  @Column({
    name: 'setup_token_expires_at',
    type: 'timestamptz',
    nullable: true,
  })
  setupTokenExpiresAt: Date | null;

  @Index({ unique: true, where: '"credential_hash" IS NOT NULL' })
  @Column({ name: 'credential_hash', type: 'varchar', nullable: true })
  credentialHash: string | null;

  @Column({ name: 'last_seen_at', type: 'timestamptz', nullable: true })
  lastSeenAt: Date | null;

  @Column({ name: 'confirm_file_changes', default: false })
  confirmFileChanges: boolean;

  @Column({ name: 'confirm_commands', default: false })
  confirmCommands: boolean;

  @Column({
    name: 'confirmed_tools',
    type: 'text',
    array: true,
    default: () => "'{}'",
  })
  confirmedTools: string[];

  @Column({ type: 'jsonb', nullable: true })
  manifest: EnvironmentManifestSnapshot | null;

  @OneToMany(() => EnvironmentAssignmentRecord, (a) => a.environment)
  assignments?: EnvironmentAssignmentRecord[];
}
