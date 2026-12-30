import { EntitySchema } from 'typeorm';
import { EnvironmentAssignmentScope } from 'src/domain/environments/domain/environment-assignment-scope.enum';
import { EnvironmentAssignmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment-assignment.record';
import { EnvironmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment.record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/persistence/local/schema/org.record';
import { TeamRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team.record';

const orgSchema = new EntitySchema<OrgRecord>({
  name: 'OrgRecord',
  target: OrgRecord,
  tableName: 'orgs',
  columns: { id: { type: String, primary: true }, name: { type: String } },
});

const teamSchema = new EntitySchema<TeamRecord>({
  name: 'TeamRecord',
  target: TeamRecord,
  tableName: 'teams',
  columns: {
    id: { type: String, primary: true },
    name: { type: String },
    orgId: { type: String, name: 'org_id' },
  },
  relations: {
    org: {
      type: 'many-to-one',
      target: 'OrgRecord',
      joinColumn: { name: 'org_id' },
      onDelete: 'CASCADE',
    },
  },
});

const environmentSchema = new EntitySchema<EnvironmentRecord>({
  name: 'EnvironmentRecord',
  target: EnvironmentRecord,
  tableName: 'environments',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    orgId: { type: String, name: 'org_id' },
    name: { type: String, length: 100 },
    description: { type: 'text', nullable: true },
    instructions: { type: 'text', nullable: true },
    setupTokenHash: { type: String, name: 'setup_token_hash', nullable: true },
    setupTokenExpiresAt: {
      type: 'timestamptz',
      name: 'setup_token_expires_at',
      nullable: true,
    },
    credentialHash: { type: String, name: 'credential_hash', nullable: true },
    lastSeenAt: { type: 'timestamptz', name: 'last_seen_at', nullable: true },
    confirmFileChanges: {
      type: Boolean,
      name: 'confirm_file_changes',
      default: false,
    },
    confirmCommands: {
      type: Boolean,
      name: 'confirm_commands',
      default: false,
    },
    confirmedTools: {
      type: 'text',
      name: 'confirmed_tools',
      array: true,
      default: () => "'{}'",
    },
    manifest: { type: 'jsonb', nullable: true },
  },
  indices: [{ columns: ['orgId', 'name'], unique: true }],
  relations: {
    org: {
      type: 'many-to-one',
      target: 'OrgRecord',
      joinColumn: { name: 'org_id' },
      onDelete: 'CASCADE',
    },
    assignments: {
      type: 'one-to-many',
      target: 'EnvironmentAssignmentRecord',
      inverseSide: 'environment',
    },
  },
});

const assignmentSchema = new EntitySchema<EnvironmentAssignmentRecord>({
  name: 'EnvironmentAssignmentRecord',
  target: EnvironmentAssignmentRecord,
  tableName: 'environment_assignments',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    environmentId: { type: String, name: 'environment_id' },
    scope: { type: 'enum', enum: EnvironmentAssignmentScope },
    teamId: { type: String, name: 'team_id', nullable: true },
  },
  indices: [
    { columns: ['environmentId'], unique: true, where: `"scope" = 'org'` },
    {
      columns: ['environmentId', 'teamId'],
      unique: true,
      where: `"scope" = 'team'`,
    },
  ],
  relations: {
    environment: {
      type: 'many-to-one',
      target: 'EnvironmentRecord',
      joinColumn: { name: 'environment_id' },
      inverseSide: 'assignments',
      onDelete: 'CASCADE',
    },
    team: {
      type: 'many-to-one',
      target: 'TeamRecord',
      joinColumn: { name: 'team_id' },
      onDelete: 'CASCADE',
    },
  },
});

/**
 * The tables of the environments module and the ones they reference, without
 * loading the whole entity graph, for integration specs on a fresh schema.
 */
export const environmentEntitySchemas = [
  orgSchema,
  teamSchema,
  environmentSchema,
  assignmentSchema,
];
