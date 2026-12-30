import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { EnvironmentAssignments } from 'src/domain/environments/domain/environment-assignments';
import { EnvironmentConfirmations } from 'src/domain/environments/domain/environment-confirmations';
import { EnvironmentAssignmentScope } from 'src/domain/environments/domain/environment-assignment-scope.enum';
import { EnvironmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment.record';
import { EnvironmentAssignmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment-assignment.record';

export class EnvironmentMapper {
  /** `record.assignments` must be loaded. */
  static toDomain(record: EnvironmentRecord): Environment {
    return new Environment({
      id: record.id,
      orgId: record.orgId,
      name: record.name,
      description: record.description,
      instructions: record.instructions,
      setupTokenHash: record.setupTokenHash,
      setupTokenExpiresAt: record.setupTokenExpiresAt,
      credentialHash: record.credentialHash,
      lastSeenAt: record.lastSeenAt,
      manifest: record.manifest,
      assignments: EnvironmentMapper.assignmentsToDomain(
        record.assignments ?? [],
      ),
      confirmations: new EnvironmentConfirmations({
        fileChanges: record.confirmFileChanges,
        commands: record.confirmCommands,
        pluginTools: record.confirmedTools,
      }),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  static toRecord(environment: Environment): EnvironmentRecord {
    const record = new EnvironmentRecord();
    record.id = environment.id;
    record.orgId = environment.orgId;
    record.name = environment.name;
    record.description = environment.description;
    record.instructions = environment.instructions;
    record.setupTokenHash = environment.setupTokenHash;
    record.setupTokenExpiresAt = environment.setupTokenExpiresAt;
    record.credentialHash = environment.credentialHash;
    record.lastSeenAt = environment.lastSeenAt;
    record.manifest = environment.manifest;
    record.confirmFileChanges = environment.confirmations.fileChanges;
    record.confirmCommands = environment.confirmations.commands;
    record.confirmedTools = [...environment.confirmations.pluginTools];
    record.createdAt = environment.createdAt;
    record.updatedAt = environment.updatedAt;
    return record;
  }

  static assignmentsToRecords(
    environmentId: UUID,
    assignments: EnvironmentAssignments,
  ): EnvironmentAssignmentRecord[] {
    const scopes: { scope: EnvironmentAssignmentScope; teamId: UUID | null }[] =
      [
        ...(assignments.organization
          ? [{ scope: EnvironmentAssignmentScope.ORG, teamId: null }]
          : []),
        ...assignments.teamIds.map((teamId) => ({
          scope: EnvironmentAssignmentScope.TEAM,
          teamId,
        })),
      ];
    return scopes.map(({ scope, teamId }) => {
      const record = new EnvironmentAssignmentRecord();
      record.id = randomUUID();
      record.environmentId = environmentId;
      record.scope = scope;
      record.teamId = teamId;
      return record;
    });
  }

  private static assignmentsToDomain(
    records: EnvironmentAssignmentRecord[],
  ): EnvironmentAssignments {
    return new EnvironmentAssignments({
      organization: records.some(
        (record) => record.scope === EnvironmentAssignmentScope.ORG,
      ),
      teamIds: records
        .filter((record) => record.scope === EnvironmentAssignmentScope.TEAM)
        .map((record) => record.teamId)
        .filter((teamId): teamId is UUID => teamId !== null),
    });
  }
}
