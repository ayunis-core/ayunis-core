import type { UUID } from 'crypto';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseRecord } from 'src/common/db/base-record';
import { SingleOwnerCheck } from 'src/domain/ownership/infrastructure/persistence/single-owner-check.decorator';
import { WorkspaceRecord } from 'src/domain/workspaces/infrastructure/persistence/local/schema/workspace.record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/persistence/local/schema/org.record';
import { TeamRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team.record';
import { UserRecord } from 'src/iam/users/infrastructure/persistence/local/schema/user.record';
import { RecordingTemplateRecord } from './recording-template.record';

export const ORG_DEFAULT_PREDICATE = '"isOrgOwned" = true';

@Entity('recording_template_defaults')
@SingleOwnerCheck('recording_template_defaults')
@Index(['userId'], { unique: true, where: '"userId" IS NOT NULL' })
@Index(['workspaceId'], { unique: true, where: '"workspaceId" IS NOT NULL' })
@Index(['teamId'], { unique: true, where: '"teamId" IS NOT NULL' })
@Index(['orgId'], { unique: true, where: ORG_DEFAULT_PREDICATE })
export class RecordingTemplateDefaultRecord extends BaseRecord {
  @Column()
  orgId: UUID;

  @ManyToOne(() => OrgRecord, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'orgId' })
  org: OrgRecord;

  @Column({ type: 'varchar', nullable: true })
  userId: UUID | null;

  @ManyToOne(() => UserRecord, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: UserRecord | null;

  @Column({ type: 'varchar', nullable: true })
  workspaceId: UUID | null;

  @ManyToOne(() => WorkspaceRecord, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspaceId' })
  workspace: WorkspaceRecord | null;

  @Column({ type: 'varchar', nullable: true })
  teamId: UUID | null;

  @ManyToOne(() => TeamRecord, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'teamId' })
  team: TeamRecord | null;

  @Column({ default: false })
  isOrgOwned: boolean;

  /** Null for the built-in template, which is not stored. */
  @Column({ type: 'varchar', nullable: true })
  @Index()
  templateId: UUID | null;

  @ManyToOne(() => RecordingTemplateRecord, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'templateId' })
  template: RecordingTemplateRecord | null;
}
