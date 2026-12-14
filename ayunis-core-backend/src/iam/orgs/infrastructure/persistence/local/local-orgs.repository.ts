import { Injectable, Logger } from '@nestjs/common';
import {
  OrgsRepository,
  OrgsPagination,
  OrgsFilters,
} from 'src/iam/orgs/application/ports/orgs.repository.port';
import { Org } from 'src/iam/orgs/domain/org.entity';
import {
  Brackets,
  EntityManager,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { isUUID } from 'class-validator';
import { OrgRecord } from 'src/iam/orgs/infrastructure/persistence/local/schema/org.record';
import {
  ORG_LIFECYCLE_STATUSES,
  type OrgLifecycleCounts,
  type OrgLifecycleStatus,
} from 'src/iam/orgs/application/models/org-lifecycle-status.model';
import { orgLifecycleStatusSql } from './org-lifecycle-sql';
import { OrgMapper } from 'src/iam/orgs/infrastructure/persistence/local/mappers/org.mapper';
import { isDatabaseUnavailableError } from 'src/common/errors/database-unavailable-error.classifier';
import { ServiceUnavailableError } from 'src/common/errors/service-unavailable.error';
import { UUID } from 'crypto';
import {
  OrgNotFoundError,
  OrgCreationFailedError,
  OrgUpdateFailedError,
  OrgRetrievalFailedError,
} from 'src/iam/orgs/application/orgs.errors';
import { Paginated } from 'src/common/pagination/paginated.entity';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { applySort } from 'src/common/db/apply-sort';
import type { Sort } from 'src/common/sorting/sort';
import { OrgsSortField } from 'src/iam/orgs/domain/orgs-sort-field.enum';

const ORGS_SORT_COLUMNS: Record<OrgsSortField, string> = {
  [OrgsSortField.NAME]: 'org.name',
  [OrgsSortField.CREATED_AT]: 'org.createdAt',
};

@Injectable()
export class LocalOrgsRepository extends OrgsRepository {
  private readonly logger = new Logger(LocalOrgsRepository.name);

  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
    this.logger.log('constructor');
  }

  private getManager(): EntityManager {
    return this.txHost.tx;
  }

  private get orgRepository(): Repository<OrgRecord> {
    return this.getManager().getRepository(OrgRecord);
  }

  async findById(id: UUID, lockForLifecycle = false): Promise<Org> {
    this.logger.log({ id }, 'findById');

    try {
      const orgEntity = await this.orgRepository.findOne({
        where: { id },
        ...(lockForLifecycle
          ? { lock: { mode: 'pessimistic_read' as const } }
          : {}),
      });
      if (!orgEntity) {
        this.logger.warn({ id }, 'Organization not found');
        throw new OrgNotFoundError(id);
      }

      this.logger.debug({ id, name: orgEntity.name }, 'Organization found');
      return OrgMapper.toDomain(orgEntity);
    } catch (error) {
      if (error instanceof OrgNotFoundError) {
        // Already logged and correctly typed, just rethrow
        throw error;
      }

      const err = error instanceof Error ? error : new Error('Unknown error');
      this.logger.error({ err, id }, 'Error finding organization');
      if (isDatabaseUnavailableError(err)) {
        throw new ServiceUnavailableError(err);
      }
      throw new OrgRetrievalFailedError(err.message);
    }
  }

  async findByUserId(userId: UUID): Promise<Org> {
    this.logger.log({ userId }, 'findByUserId');

    const orgEntity = await this.orgRepository.findOne({
      where: { users: { id: userId } },
    });

    if (!orgEntity) {
      this.logger.warn({ userId }, 'Organization not found');
      throw new OrgNotFoundError(userId);
    }

    return OrgMapper.toDomain(orgEntity);
  }

  async findAllIds(): Promise<UUID[]> {
    const orgs = await this.orgRepository.find({
      select: { id: true },
    });
    return orgs.map((org) => org.id);
  }

  private nameOrIdMatches(search: string): Brackets {
    return new Brackets((where) => {
      where.where('org.name ILIKE :search', { search: `%${search}%` });
      // org.id is varchar holding lower-case randomUUID() values, so normalize the
      // input instead of lower(org.id), which would bypass the primary-key index.
      if (isUUID(search)) {
        where.orWhere('org.id = :searchId', { searchId: search.toLowerCase() });
      }
    });
  }

  private applySuperAdminFilters(
    queryBuilder: SelectQueryBuilder<OrgRecord>,
    filters?: OrgsFilters,
  ): void {
    const search = filters?.search?.trim();
    if (search) {
      queryBuilder.andWhere(this.nameOrIdMatches(search));
    }

    const lifecycle = filters?.lifecycle ?? 'all';
    if (lifecycle !== 'all') {
      queryBuilder.andWhere(
        `${orgLifecycleStatusSql(queryBuilder)} = :lifecycle`,
        {
          lifecycle,
          now: new Date(),
        },
      );
    }
  }

  async findAllForSuperAdmin(
    pagination: OrgsPagination,
    filters: OrgsFilters,
    sort: Sort<OrgsSortField>,
  ): Promise<Paginated<Org>> {
    this.logger.log(
      {
        limit: pagination.limit,
        offset: pagination.offset,
        text: filters.search,
        sort,
      },
      'findAllForSuperAdmin',
    );

    try {
      const queryBuilder = applySort(
        this.orgRepository
          .createQueryBuilder('org')
          .leftJoinAndSelect('org.users', 'users'),
        ORGS_SORT_COLUMNS,
        sort,
        'org.id',
      );
      this.applySuperAdminFilters(queryBuilder, filters);

      // Apply pagination and get data with count in one call
      // getManyAndCount() automatically uses COUNT(DISTINCT org.id) for correct totals with joins
      const [orgRecords, total] = await queryBuilder
        .skip(pagination.offset)
        .take(pagination.limit)
        .getManyAndCount();

      const orgs = orgRecords.map((record) => OrgMapper.toDomain(record));

      return new Paginated<Org>({
        data: orgs,
        limit: pagination.limit,
        offset: pagination.offset,
        total,
      });
    } catch (error) {
      const err = error instanceof Error ? error : new Error('Unknown error');
      this.logger.error(
        {
          err,
        },
        'Failed to retrieve organizations for super admin',
      );
      throw new OrgRetrievalFailedError(err.message);
    }
  }

  async countByLifecycleStatus(search?: string): Promise<OrgLifecycleCounts> {
    const queryBuilder = this.orgRepository
      .createQueryBuilder('org')
      .setParameter('now', new Date());
    const trimmed = search?.trim();
    if (trimmed) {
      queryBuilder.where(this.nameOrIdMatches(trimmed));
    }
    const rows = await queryBuilder
      .select(orgLifecycleStatusSql(queryBuilder), 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('status')
      .getRawMany<{ status: OrgLifecycleStatus; count: string }>();

    const counts = Object.fromEntries(
      ORG_LIFECYCLE_STATUSES.map((status) => [status, 0]),
    ) as Record<OrgLifecycleStatus, number>;
    for (const row of rows) {
      counts[row.status] = Number(row.count);
    }
    const total = ORG_LIFECYCLE_STATUSES.reduce(
      (sum, status) => sum + counts[status],
      0,
    );
    return { ...counts, total };
  }

  async findLifecycleStatuses(
    orgIds: UUID[],
  ): Promise<Map<UUID, OrgLifecycleStatus>> {
    if (orgIds.length === 0) return new Map();
    const queryBuilder = this.orgRepository
      .createQueryBuilder('org')
      .select('org.id', 'id')
      .where('org.id IN (:...orgIds)', { orgIds })
      .setParameter('now', new Date());
    queryBuilder.addSelect(orgLifecycleStatusSql(queryBuilder), 'status');
    const rows = await queryBuilder.getRawMany<{
      id: UUID;
      status: OrgLifecycleStatus;
    }>();
    return new Map(rows.map((row) => [row.id, row.status]));
  }

  async create(org: Org): Promise<Org> {
    this.logger.log({ id: org.id, name: org.name }, 'create');

    try {
      const orgEntity = OrgMapper.toEntity(org);
      const savedOrgEntity = await this.orgRepository.save(orgEntity);

      this.logger.debug(
        {
          id: savedOrgEntity.id,
          name: savedOrgEntity.name,
        },
        'Organization created successfully',
      );

      return OrgMapper.toDomain(savedOrgEntity);
    } catch (error) {
      const err = error instanceof Error ? error : new Error('Unknown error');
      this.logger.error(
        {
          err,
          id: org.id,
          name: org.name,
        },
        'Error creating organization',
      );

      throw new OrgCreationFailedError(
        `Failed to create organization: ${err.message}`,
      );
    }
  }

  async updateName(id: UUID, name: string): Promise<Org> {
    this.logger.log({ id, name }, 'updateName');

    try {
      // Targeted UPDATE ... RETURNING instead of save(): the org record's
      // `users` relation cascades, so persisting a mapped OrgRecord loaded
      // without its users would rewrite org membership.
      const result = await this.orgRepository
        .createQueryBuilder()
        .update(OrgRecord)
        .set({ name })
        .where('id = :id', { id })
        .returning('*')
        .execute();

      const updatedRecord = (result.raw as OrgRecord[]).at(0);
      if (!updatedRecord) {
        this.logger.warn(
          { id },
          'Attempted to update non-existent organization',
        );
        throw new OrgNotFoundError(id);
      }

      this.logger.debug(
        {
          id: updatedRecord.id,
          name: updatedRecord.name,
        },
        'Organization updated successfully',
      );

      return OrgMapper.toDomain(updatedRecord);
    } catch (error) {
      if (error instanceof OrgNotFoundError) {
        // Already logged and correctly typed, just rethrow
        throw error;
      }

      const err = error instanceof Error ? error : new Error('Unknown error');
      this.logger.error(
        {
          err,
          id,
          name,
        },
        'Error updating organization',
      );

      throw new OrgUpdateFailedError(id, err.message);
    }
  }

  async updateUsageVisibility(
    id: UUID,
    hideIndividualUsage: boolean,
  ): Promise<Org> {
    const result = await this.orgRepository
      .createQueryBuilder()
      .update(OrgRecord)
      .set({ hideIndividualUsage })
      .where('id = :id', { id })
      .returning('*')
      .execute();
    const record = (result.raw as OrgRecord[]).at(0);
    if (!record) throw new OrgNotFoundError(id);
    return OrgMapper.toDomain(record);
  }

  async markSetupCompleted(id: UUID): Promise<boolean> {
    const result = await this.orgRepository
      .createQueryBuilder()
      .update(OrgRecord)
      .set({ setupCompletedAt: () => 'now()' })
      .where('id = :id AND "setupCompletedAt" IS NULL', { id })
      .execute();
    return (result.affected ?? 0) > 0;
  }

  async updateArchived(id: UUID, archived: boolean): Promise<Org> {
    const result = await this.orgRepository
      .createQueryBuilder()
      .update(OrgRecord)
      .set({
        archived,
        sessionVersion: () =>
          archived
            ? '"sessionVersion" + CASE WHEN "archived" = false THEN 1 ELSE 0 END'
            : '"sessionVersion"',
      })
      .where('id = :id', { id })
      .returning('*')
      .execute();
    const record = (result.raw as OrgRecord[]).at(0);
    if (!record) throw new OrgNotFoundError(id);
    return OrgMapper.toDomain(record);
  }

  async lockForLifecycleMutation(id: UUID): Promise<void> {
    try {
      const record = await this.orgRepository.findOne({
        select: { id: true },
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!record) throw new OrgNotFoundError(id);
    } catch (error) {
      if (error instanceof OrgNotFoundError) throw error;
      const err = error instanceof Error ? error : new Error('Unknown error');
      throw new OrgRetrievalFailedError(err.message);
    }
  }

  async delete(id: UUID, confirmationName?: string): Promise<void> {
    const result = await this.orgRepository.delete({
      id,
      ...(confirmationName !== undefined ? { name: confirmationName } : {}),
    });
    if (!result.affected) throw new OrgNotFoundError(id);
  }
}
