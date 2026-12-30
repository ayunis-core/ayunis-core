import {
  Check,
  Column,
  Entity,
  ManyToOne,
  ManyToMany,
  JoinTable,
  JoinColumn,
  Index,
} from 'typeorm';
import { BaseRecord } from 'src/common/db/base-record';
import { UUID } from 'crypto';
import { UserRecord } from 'src/iam/users/infrastructure/persistence/local/schema/user.record';
import { SourceRecord } from 'src/domain/sources/infrastructure/persistence/local/schema/source.record';
import { McpIntegrationRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/mcp-integration.record';
import { KnowledgeBaseRecord } from 'src/domain/knowledge-bases/infrastructure/persistence/local/schema/knowledge-base.record';
import { WorkspaceRecord } from 'src/domain/workspaces/infrastructure/persistence/local/schema/workspace.record';
import { TeamRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team.record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/persistence/local/schema/org.record';
import { EnvironmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment.record';

@Entity({ name: 'skills' })
@Check(
  'CHK_skills_single_owner',
  'num_nonnulls("userId", "workspaceId", "teamId", "orgId") = 1',
)
@Index(['name', 'userId'], { unique: true, where: '"workspaceId" IS NULL' })
@Index(['name', 'workspaceId'], {
  unique: true,
  where: '"workspaceId" IS NOT NULL',
})
@Index(['name', 'teamId'], { unique: true, where: '"teamId" IS NOT NULL' })
@Index(['name', 'orgId'], { unique: true, where: '"orgId" IS NOT NULL' })
export class SkillRecord extends BaseRecord {
  @Column({ nullable: false })
  name: string;

  @Column({ nullable: false })
  shortDescription: string;

  @Column({ nullable: false })
  instructions: string;

  @Column({ nullable: true, type: 'varchar', length: 255 })
  marketplaceIdentifier: string | null;

  @Column({ type: 'varchar', nullable: true })
  userId: UUID | null;

  @ManyToOne(() => UserRecord, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: UserRecord | null;

  @Index()
  @Column({ type: 'varchar', nullable: true })
  workspaceId: UUID | null;

  @ManyToOne(() => WorkspaceRecord, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspaceId' })
  workspace: WorkspaceRecord | null;

  @Index()
  @Column({ type: 'varchar', nullable: true })
  teamId: UUID | null;

  @ManyToOne(() => TeamRecord, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'teamId' })
  team: TeamRecord | null;

  @Index()
  @Column({ type: 'varchar', nullable: true })
  orgId: UUID | null;

  @ManyToOne(() => OrgRecord, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orgId' })
  org: OrgRecord | null;

  // Only authoritative for team- and org-owned skills, whose state is global.
  // Personal and workspace state lives in skill_activations.
  @Column({ default: false })
  isActive: boolean;

  @Column({ default: false })
  isPinned: boolean;

  /**
   * The remote environment the skill works with. Deleting the environment
   * keeps the skill; only the reference goes. Indexed only where set, which
   * few skills are.
   */
  @Index({ where: '"required_environment_id" IS NOT NULL' })
  @Column({ name: 'required_environment_id', type: 'varchar', nullable: true })
  requiredEnvironmentId: UUID | null;

  @ManyToOne(() => EnvironmentRecord, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'required_environment_id' })
  requiredEnvironment?: EnvironmentRecord;

  @ManyToMany(() => SourceRecord)
  @JoinTable({ name: 'skill_sources' })
  sources?: SourceRecord[];

  @ManyToMany(() => McpIntegrationRecord)
  @JoinTable({ name: 'skill_mcp_integrations' })
  mcpIntegrations?: McpIntegrationRecord[];

  @ManyToMany(() => KnowledgeBaseRecord)
  @JoinTable({ name: 'skill_knowledge_bases' })
  knowledgeBases?: KnowledgeBaseRecord[];
}
