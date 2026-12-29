import type { UUID } from 'crypto';
import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseRecord } from 'src/common/db/base-record';
import { TeamRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team.record';
import { EnvironmentAssignmentScope } from 'src/domain/environments/domain/environment-assignment-scope.enum';
import { EnvironmentRecord } from './environment.record';

/** One organization assignment and one per team, per environment. */
@Entity({ name: 'environment_assignments' })
@Index(['environmentId'], { unique: true, where: `"scope" = 'org'` })
@Index(['environmentId', 'teamId'], { unique: true, where: `"scope" = 'team'` })
@Check(
  'CHK_environment_assignments_scope_team',
  `("scope" = 'org' AND "team_id" IS NULL) OR ("scope" = 'team' AND "team_id" IS NOT NULL)`,
)
export class EnvironmentAssignmentRecord extends BaseRecord {
  @Column({ name: 'environment_id' })
  environmentId: UUID;

  @ManyToOne(() => EnvironmentRecord, (e) => e.assignments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'environment_id' })
  environment: EnvironmentRecord;

  @Column({ type: 'enum', enum: EnvironmentAssignmentScope })
  scope: EnvironmentAssignmentScope;

  @Index()
  @Column({ name: 'team_id', type: 'varchar', nullable: true })
  teamId: UUID | null;

  @ManyToOne(() => TeamRecord, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'team_id' })
  team: TeamRecord | null;
}
