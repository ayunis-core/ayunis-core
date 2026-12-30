import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import type { UUID } from 'crypto';
import {
  EntityManager,
  QueryFailedError,
  Repository,
  type QueryDeepPartialEntity,
} from 'typeorm';
import {
  EnvironmentsRepository,
  type EnvironmentChanges,
  type EnvironmentWriteResult,
  type RunnerActivity,
  type SetupTokenChange,
} from 'src/domain/environments/application/ports/environments.repository.port';
import type { RunnerCredential } from 'src/domain/environments/application/models/runner-credential.model';
import type { Environment } from 'src/domain/environments/domain/environment.entity';
import { EnvironmentAssignmentScope } from 'src/domain/environments/domain/environment-assignment-scope.enum';
import { EnvironmentMapper } from 'src/domain/environments/infrastructure/persistence/postgres/mappers/environment.mapper';
import { EnvironmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment.record';
import { EnvironmentAssignmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment-assignment.record';
import { TeamRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team.record';

const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';

type ConstraintFailure = 'name_taken' | 'team_not_found';

interface ExchangedRow {
  id: UUID;
  org_id: UUID;
}

/** Runner activity is no edit of the environment, so `updated_at` stays. */
const KEEP_UPDATED_AT = () => '"updatedAt"';

@Injectable()
export class PostgresEnvironmentsRepository extends EnvironmentsRepository {
  constructor(
    @InjectRepository(EnvironmentRecord)
    private readonly defaultRepository: Repository<EnvironmentRecord>,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get manager(): EntityManager {
    const manager = this.txHost.tx as EntityManager | undefined;
    return manager ?? this.defaultRepository.manager;
  }

  async findAllByOrg(orgId: UUID): Promise<Environment[]> {
    const records = await this.manager.find(EnvironmentRecord, {
      where: { orgId },
      relations: { assignments: true },
      order: { name: 'ASC' },
    });
    return records.map((record) => EnvironmentMapper.toDomain(record));
  }

  async findByIdInOrg(id: UUID, orgId: UUID): Promise<Environment | null> {
    const record = await this.findWithAssignments(this.manager, id, orgId);
    return record ? EnvironmentMapper.toDomain(record) : null;
  }

  async findAssigned(orgId: UUID, teamIds: UUID[]): Promise<Environment[]> {
    const records = await this.manager
      .createQueryBuilder(EnvironmentRecord, 'environment')
      .leftJoinAndSelect('environment.assignments', 'assignment')
      .where('environment.orgId = :orgId', { orgId })
      .andWhere((query) => {
        const matching = query
          .subQuery()
          .select('1')
          .from(EnvironmentAssignmentRecord, 'matched')
          .where('matched.environmentId = environment.id')
          .andWhere(
            '(matched.scope = :orgScope OR (matched.scope = :teamScope AND matched.teamId = ANY(:teamIds)))',
          )
          .getQuery();
        return `EXISTS ${matching}`;
      })
      .setParameters({
        orgScope: EnvironmentAssignmentScope.ORG,
        teamScope: EnvironmentAssignmentScope.TEAM,
        teamIds,
      })
      .orderBy('environment.name', 'ASC')
      .getMany();
    return records.map((record) => EnvironmentMapper.toDomain(record));
  }

  async create(environment: Environment): Promise<EnvironmentWriteResult> {
    try {
      await this.manager.transaction(async (manager) => {
        await manager.insert(
          EnvironmentRecord,
          EnvironmentMapper.toRecord(environment),
        );
        await this.insertAssignments(manager, environment.id, environment);
      });
    } catch (error) {
      return { status: this.constraintFailure(error) };
    }
    return { status: 'ok', environment };
  }

  async update(
    id: UUID,
    orgId: UUID,
    changes: EnvironmentChanges,
  ): Promise<EnvironmentWriteResult> {
    try {
      return await this.manager.transaction(async (manager) => {
        const updated = await manager
          .createQueryBuilder()
          .update(EnvironmentRecord)
          .set(this.scalarChanges(changes))
          .where('id = :id AND org_id = :orgId', { id, orgId })
          .execute();
        if (!updated.affected) return { status: 'not_found' } as const;

        if (changes.assignments) {
          await manager.delete(EnvironmentAssignmentRecord, {
            environmentId: id,
          });
          await this.insertAssignments(manager, id, changes);
        }
        const record = await this.findWithAssignments(manager, id, orgId);
        if (!record) return { status: 'not_found' } as const;
        return {
          status: 'ok',
          environment: EnvironmentMapper.toDomain(record),
        } as const;
      });
    } catch (error) {
      return { status: this.constraintFailure(error) };
    }
  }

  async replaceSetupToken(
    id: UUID,
    orgId: UUID,
    token: SetupTokenChange,
  ): Promise<Environment | null> {
    return this.manager.transaction(async (manager) => {
      const updated = await manager.update(
        EnvironmentRecord,
        { id, orgId },
        { setupTokenHash: token.hash, setupTokenExpiresAt: token.expiresAt },
      );
      if (!updated.affected) return null;
      const record = await this.findWithAssignments(manager, id, orgId);
      return record ? EnvironmentMapper.toDomain(record) : null;
    });
  }

  async delete(id: UUID, orgId: UUID): Promise<boolean> {
    const result = await this.manager.delete(EnvironmentRecord, { id, orgId });
    return (result.affected ?? 0) > 0;
  }

  async findOrgIdBySetupTokenHash(
    setupTokenHash: string,
  ): Promise<UUID | null> {
    const record = await this.manager.findOne(EnvironmentRecord, {
      select: { id: true, orgId: true },
      where: { setupTokenHash },
    });
    return record?.orgId ?? null;
  }

  async exchangeSetupToken(
    setupTokenHash: string,
    credentialHash: string,
    now: Date,
  ): Promise<RunnerCredential | null> {
    const result = await this.manager
      .createQueryBuilder()
      .update(EnvironmentRecord)
      .set({
        credentialHash,
        setupTokenHash: null,
        setupTokenExpiresAt: null,
      })
      .where(
        'setup_token_hash = :setupTokenHash AND setup_token_expires_at > :now',
        { setupTokenHash, now },
      )
      .returning('"id", "org_id"')
      .execute();
    const row = (result.raw as ExchangedRow[]).at(0);
    if (!row) return null;
    return { environmentId: row.id, orgId: row.org_id, credentialHash };
  }

  async findRunnerCredential(
    credentialHash: string,
  ): Promise<RunnerCredential | null> {
    const record = await this.manager.findOne(EnvironmentRecord, {
      select: { id: true, orgId: true, credentialHash: true },
      where: { credentialHash },
    });
    if (!record?.credentialHash) return null;
    return {
      environmentId: record.id,
      orgId: record.orgId,
      credentialHash: record.credentialHash,
    };
  }

  async recordRunnerActivity(
    credential: RunnerCredential,
    activity: RunnerActivity,
  ): Promise<boolean> {
    const set: QueryDeepPartialEntity<EnvironmentRecord> = {
      lastSeenAt: activity.seenAt,
      updatedAt: KEEP_UPDATED_AT,
    };
    if (activity.manifest) set.manifest = activity.manifest;
    const result = await this.manager
      .createQueryBuilder()
      .update(EnvironmentRecord)
      .set(set)
      .where('id = :id AND credential_hash = :credentialHash', {
        id: credential.environmentId,
        credentialHash: credential.credentialHash,
      })
      .execute();
    return (result.affected ?? 0) > 0;
  }

  async revokeCredential(id: UUID, orgId: UUID): Promise<Environment | null> {
    return this.manager.transaction(async (manager) => {
      const updated = await manager.update(
        EnvironmentRecord,
        { id, orgId },
        { credentialHash: null },
      );
      if (!updated.affected) return null;
      const record = await this.findWithAssignments(manager, id, orgId);
      return record ? EnvironmentMapper.toDomain(record) : null;
    });
  }

  private findWithAssignments(
    manager: EntityManager,
    id: UUID,
    orgId: UUID,
  ): Promise<EnvironmentRecord | null> {
    return manager.findOne(EnvironmentRecord, {
      where: { id, orgId },
      relations: { assignments: true },
    });
  }

  private async insertAssignments(
    manager: EntityManager,
    environmentId: UUID,
    { assignments }: Pick<EnvironmentChanges, 'assignments'>,
  ): Promise<void> {
    if (!assignments) return;
    const records = EnvironmentMapper.assignmentsToRecords(
      environmentId,
      assignments,
    );
    if (records.length === 0) return;
    await manager.insert(EnvironmentAssignmentRecord, records);
  }

  private scalarChanges(
    changes: EnvironmentChanges,
  ): QueryDeepPartialEntity<EnvironmentRecord> {
    const set: QueryDeepPartialEntity<EnvironmentRecord> = {
      updatedAt: () => 'CURRENT_TIMESTAMP',
    };
    if (changes.name !== undefined) set.name = changes.name;
    if (changes.description !== undefined) {
      set.description = changes.description;
    }
    if (changes.instructions !== undefined) {
      set.instructions = changes.instructions;
    }
    if (changes.confirmations) {
      set.confirmFileChanges = changes.confirmations.fileChanges;
      set.confirmCommands = changes.confirmations.commands;
      set.confirmedTools = [...changes.confirmations.pluginTools];
    }
    return set;
  }

  /** Rethrows anything but the name and team constraints. */
  private constraintFailure(error: unknown): ConstraintFailure {
    if (error instanceof QueryFailedError) {
      const { code, constraint } = error.driverError as {
        code?: string;
        constraint?: string;
      };
      if (code === PG_UNIQUE_VIOLATION && constraint === this.nameIndex()) {
        return 'name_taken';
      }
      if (
        code === PG_FOREIGN_KEY_VIOLATION &&
        constraint !== undefined &&
        constraint === this.teamForeignKey()
      ) {
        return 'team_not_found';
      }
    }
    throw error;
  }

  private nameIndex(): string | undefined {
    return this.defaultRepository.metadata.indices.find(
      (index) =>
        index.isUnique &&
        index.columns.map((column) => column.propertyName).join() ===
          'orgId,name',
    )?.name;
  }

  private teamForeignKey(): string | undefined {
    return this.manager
      .getRepository(EnvironmentAssignmentRecord)
      .metadata.foreignKeys.find(
        (foreignKey) =>
          foreignKey.referencedEntityMetadata.target === TeamRecord,
      )?.name;
  }
}
