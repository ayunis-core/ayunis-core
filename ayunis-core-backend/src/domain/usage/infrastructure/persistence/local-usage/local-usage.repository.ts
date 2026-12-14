import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { UUID } from 'crypto';
import { Usage } from 'src/domain/usage/domain/usage.entity';
import { AttributionType } from 'src/domain/usage/domain/value-objects/attribution';
import type { UserUsageResult } from 'src/domain/usage/application/models/user-usage-result.model';
import {
  UsageRepository,
  ProviderUsage,
  ModelDistribution,
  type ProviderUsageParams,
  type ModelDistributionParams,
  type UserUsageParams,
  type UsageStatsParams,
  type ApiKeyUsageParams,
  type CategoryUsageParams,
  ApiKeyUsageItem,
  CategoryUsage,
  type OrganizationCreditTotal,
} from 'src/domain/usage/application/ports/usage.repository.port';
import { Paginated } from 'src/common/pagination';
import { UsageStats } from 'src/domain/usage/domain/usage-stats.entity';
import { UserUsageItem } from 'src/domain/usage/domain/user-usage-item.entity';
import { UsageRecord } from './schema/usage.record';
import { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';
import { ApiKeyRecord } from 'src/iam/api-keys/infrastructure/repositories/local/schema/api-key.record';
import { anonymiseOrganizationUsage } from 'src/domain/usage/infrastructure/persistence/local-usage/queries/anonymise-organization-usage.db-query';
import { UsageMapper } from './mappers/usage.mapper';
import { getProviderStats } from './queries/get-provider-stats.db-query';
import { getModelStats } from './queries/get-model-stats.db-query';
import { getTopModels } from './queries/get-top-models.db-query';
import { getCategoryTimeSeries } from './queries/get-category-time-series.db-query';
import { getProviderTimeSeries as queryProviderTimeSeries } from './queries/get-provider-time-series.db-query';
import { getUserUsageRows } from './queries/get-user-usage-rows.db-query';
import { getApiKeyUsageRows } from './queries/get-api-key-usage-rows.db-query';
import { countUsersForUserUsage } from './queries/count-users-for-user-usage.db-query';
import { sumCreditsForOrg } from './queries/sum-credits-for-org.db-query';
import { findUsageRecordsByOrganization } from './queries/find-usage-records-by-organization.db-query';
import { findUsageRecordsByUser } from './queries/find-usage-records-by-user.db-query';
import { getUsageAggregateStats } from './queries/get-usage-aggregate-stats.db-query';
import { countActiveUsersSince } from './queries/count-active-users-since.db-query';
import { countUsagesInRange } from './queries/count-usages-in-range.db-query';
import { UsageQueryMapper } from './mappers/usage-query.mapper';

const PG_FOREIGN_KEY_VIOLATION = '23503';
const PRINCIPAL_FOREIGN_KEYS: Record<string, 'userId' | 'apiKeyId'> = {
  FK_91e198d9fab36eceba00b08f2b6: 'userId',
  FK_82cc3e3b0ea240eec1df45598c8: 'apiKeyId',
};

function deletedPrincipalColumn(error: unknown): 'userId' | 'apiKeyId' | null {
  if (!(error instanceof QueryFailedError)) return null;
  const { code, constraint } = error.driverError as {
    code?: string;
    constraint?: string;
  };
  if (code !== PG_FOREIGN_KEY_VIOLATION || !constraint) return null;
  return PRINCIPAL_FOREIGN_KEYS[constraint] ?? null;
}

@Injectable()
export class LocalUsageRepository extends UsageRepository {
  private readonly logger = new Logger(LocalUsageRepository.name);

  constructor(
    @InjectRepository(UsageRecord)
    private readonly usageRepository: Repository<UsageRecord>,
    @InjectRepository(UserRecord)
    private readonly userRepository: Repository<UserRecord>,
    @InjectRepository(ApiKeyRecord)
    private readonly apiKeyRepository: Repository<ApiKeyRecord>,
    private readonly usageMapper: UsageMapper,
    private readonly usageQueryMapper: UsageQueryMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  /**
   * The attributed user or API key can be deleted while its work is still
   * running. Its entry is then stored like the entries the deletion already
   * set to null: attributed to the deleted principal, without an id. Retrying
   * on the foreign-key violation instead of checking first leaves no window
   * for a deletion between the check and the insert.
   */
  async save(usage: Usage): Promise<void> {
    const record = this.usageMapper.toRecord(usage);
    try {
      await this.usageRepository.save(record);
    } catch (error) {
      const column = deletedPrincipalColumn(error);
      if (!column) throw error;
      this.logger.warn(
        { usageId: usage.id, [column]: record[column] },
        'Attributed principal no longer exists, recording usage without its id',
      );
      record[column] = null;
      await this.usageRepository.save(record);
    }
  }

  async saveBatch(usages: Usage[]): Promise<void> {
    const records = usages.map((usage) => this.usageMapper.toRecord(usage));
    await this.usageRepository.save(records);
  }

  async anonymiseOrganization(
    organizationId: UUID,
    anonymousOrganizationId: UUID,
  ): Promise<number> {
    // Joins the organization deletion's transaction.
    return anonymiseOrganizationUsage(
      this.txHost.tx,
      organizationId,
      anonymousOrganizationId,
    );
  }

  async findByOrganization(
    organizationId: UUID,
    startDate?: Date,
    endDate?: Date,
  ): Promise<Usage[]> {
    const records = await findUsageRecordsByOrganization(
      this.usageRepository,
      organizationId,
      startDate,
      endDate,
    );
    return this.usageMapper.toDomainArray(records);
  }

  async findByUser(
    userId: UUID,
    startDate?: Date,
    endDate?: Date,
  ): Promise<Usage[]> {
    const records = await findUsageRecordsByUser(
      this.usageRepository,
      userId,
      startDate,
      endDate,
    );
    return this.usageMapper.toDomainArray(records);
  }

  async getProviderUsage(query: ProviderUsageParams): Promise<ProviderUsage[]> {
    // Get aggregated provider usage
    const providerStats = await getProviderStats({
      usageRepository: this.usageRepository,
      organizationId: query.organizationId,
      startDate: query.startDate,
      endDate: query.endDate,
      provider: query.provider,
      modelName: query.modelName,
    });

    const totalCredits = providerStats.reduce(
      (sum, stat) => sum + (Number(stat.credits) || 0),
      0,
    );

    const results: ProviderUsage[] = [];
    for (const stat of providerStats) {
      const timeSeriesRows = query.includeTimeSeriesData
        ? await queryProviderTimeSeries({
            usageRepository: this.usageRepository,
            organizationId: query.organizationId,
            provider: String(stat.provider),
            startDate: query.startDate,
            endDate: query.endDate,
            modelName: query.modelName,
          })
        : [];
      const timeSeries =
        this.usageQueryMapper.mapTimeSeriesRows(timeSeriesRows);
      results.push(
        this.usageQueryMapper.mapProviderRow(stat, totalCredits, timeSeries),
      );
    }
    return results.sort((a, b) => b.credits - a.credits);
  }

  async getModelDistribution(
    query: ModelDistributionParams,
  ): Promise<ModelDistribution[]> {
    const modelStats = await getModelStats({
      usageRepository: this.usageRepository,
      organizationId: query.organizationId,
      startDate: query.startDate,
      endDate: query.endDate,
      provider: query.provider,
      modelName: query.modelName,
    });

    return this.usageQueryMapper.mapModelStatsToDistribution(modelStats).items;
  }

  async getCategoryUsage(
    params: CategoryUsageParams,
  ): Promise<CategoryUsage[]> {
    const rows = await getCategoryTimeSeries({
      usageRepository: this.usageRepository,
      organizationId: params.organizationId,
      startDate: params.startDate,
      endDate: params.endDate,
    });
    return this.usageQueryMapper.mapCategoryTimeSeriesRows(rows);
  }

  async getUserUsage(query: UserUsageParams): Promise<UserUsageResult> {
    // Determine sort field and order
    const sortField = this.mapSortFieldForUsers(query.sortBy);
    const sortOrder = query.sortOrder.toUpperCase() as 'ASC' | 'DESC';

    // Fetch total count, credit sum, and rows in parallel
    const [total, totalCredits, userStats] = await Promise.all([
      countUsersForUserUsage({
        userRepository: this.userRepository,
        organizationId: query.organizationId,
        startDate: query.startDate,
        endDate: query.endDate,
        searchTerm: query.searchTerm,
      }),

      sumCreditsForOrg(
        this.usageRepository,
        query.organizationId,
        query.startDate,
        query.endDate,
      ),

      getUserUsageRows({
        userRepository: this.userRepository,
        organizationId: query.organizationId,
        startDate: query.startDate,
        endDate: query.endDate,
        searchTerm: query.searchTerm,
        sortField,
        sortOrder,
        offset: query.offset,
        limit: query.limit,
      }),
    ]);

    return {
      users: new Paginated<UserUsageItem>({
        data: this.mapUserStatsToItems(userStats),
        limit: query.limit,
        offset: query.offset,
        total,
      }),
      totalCredits,
    };
  }

  async getApiKeyUsage(params: ApiKeyUsageParams): Promise<ApiKeyUsageItem[]> {
    const rows = await getApiKeyUsageRows({
      apiKeyRepository: this.apiKeyRepository,
      organizationId: params.organizationId,
      startDate: params.startDate,
      endDate: params.endDate,
    });
    return rows.map((row) => this.usageQueryMapper.mapApiKeyUsageRow(row));
  }

  private mapUserStatsToItems(
    userStats: Array<{
      userId: unknown;
      userName?: string | null;
      userEmail?: string | null;
      credits?: string | null;
      requests?: string | null;
      lastActivity?: Date | string | null;
    }>,
  ): UserUsageItem[] {
    return userStats.map((stat) => {
      const { credits, requests, lastActivity } = this.mapUsageRow(stat);

      return new UserUsageItem({
        userId: stat.userId as UUID,
        userName: stat.userName ?? '',
        userEmail: stat.userEmail ?? '',
        credits,
        requests,
        lastActivity,
        isActive: UserUsageItem.computeIsActive(lastActivity),
      });
    });
  }

  async getUsageStats(query: UsageStatsParams): Promise<UsageStats> {
    const stats = (await getUsageAggregateStats(
      this.usageRepository,
      query.organizationId,
      query.startDate,
      query.endDate,
    )) ?? {
      totalCredits: '0',
      totalRequests: '0',
      totalUsers: '0',
    };

    // Get active users (users with activity within the configured threshold)
    const activeThresholdDate = UserUsageItem.getActiveThresholdDate();
    const activeUsers = await countActiveUsersSince(
      this.usageRepository,
      query.organizationId,
      activeThresholdDate,
    );

    // Get top models
    const topModelsResult = await getTopModels(
      this.usageRepository,
      query.organizationId,
      query.startDate,
      query.endDate,
      5,
    );

    const topModels = this.usageQueryMapper.mapTopModelRows(topModelsResult);

    return new UsageStats({
      totalCredits: (stats.totalCredits ? Number(stats.totalCredits) : 0) || 0,
      totalRequests: parseInt(stats.totalRequests, 10) || 0,
      activeUsers,
      totalUsers: parseInt(stats.totalUsers, 10) || 0,
      topModels,
    });
  }

  async getUsageCount(
    organizationId: UUID,
    startDate?: Date,
    endDate?: Date,
  ): Promise<number> {
    return await countUsagesInRange(
      this.usageRepository,
      organizationId,
      startDate,
      endDate,
    );
  }

  async getCreditsConsumed(
    organizationId: UUID,
    from: Date,
    until?: Date,
  ): Promise<number> {
    const query = this.usageRepository
      .createQueryBuilder('usage')
      .select('COALESCE(SUM(usage.creditsConsumed), 0)', 'total')
      .where('usage.organizationId = :organizationId', { organizationId })
      .andWhere('usage.createdAt >= :from', { from });
    if (until) query.andWhere('usage.createdAt < :until', { until });
    const result = await query.getRawOne<{ total: string }>();

    return parseFloat(result?.total ?? '0') || 0;
  }

  async getCreditTotalsByOrganization(
    startDate: Date,
    endDate: Date,
  ): Promise<OrganizationCreditTotal[]> {
    const rows = await this.usageRepository
      .createQueryBuilder('usage')
      .select('usage.organizationId', 'organizationId')
      .addSelect('COALESCE(SUM(usage.creditsConsumed), 0)', 'creditsConsumed')
      .where('usage.createdAt >= :startDate', { startDate })
      .andWhere('usage.createdAt < :endDate', { endDate })
      // Leaves out the anonymised entries of deleted organizations.
      .andWhere('usage.organizationId IS NOT NULL')
      .groupBy('usage.organizationId')
      .getRawMany<{ organizationId: UUID; creditsConsumed: string }>();

    return rows.map((row) => ({
      organizationId: row.organizationId,
      creditsConsumed: parseFloat(row.creditsConsumed) || 0,
    }));
  }

  async getTotalMonthlyCreditUsageForUser(
    organizationId: UUID,
    userId: UUID,
    monthStart: Date,
  ): Promise<number> {
    const result = await this.usageRepository
      .createQueryBuilder('usage')
      .select('COALESCE(SUM(usage.creditsConsumed), 0)', 'total')
      .where('usage.organizationId = :organizationId', { organizationId })
      .andWhere('usage.attributionType = :user', { user: AttributionType.USER })
      .andWhere('usage.userId = :userId', { userId })
      .andWhere('usage.createdAt >= :monthStart', { monthStart })
      .getRawOne<{ total: string }>();

    return parseFloat(result?.total ?? '0') || 0;
  }

  async getMonthlyCreditUsagePerUser(
    organizationId: UUID,
    userIds: UUID[],
    monthStart: Date,
  ): Promise<Map<UUID, number>> {
    if (userIds.length === 0) {
      return new Map();
    }

    const rows = await this.usageRepository
      .createQueryBuilder('usage')
      .select('usage.userId', 'userId')
      .addSelect('COALESCE(SUM(usage.creditsConsumed), 0)', 'total')
      .where('usage.organizationId = :organizationId', { organizationId })
      .andWhere('usage.attributionType = :user', { user: AttributionType.USER })
      .andWhere('usage.userId IN (:...userIds)', { userIds })
      .andWhere('usage.createdAt >= :monthStart', { monthStart })
      .groupBy('usage.userId')
      .getRawMany<{ userId: UUID; total: string }>();

    return new Map(rows.map((row) => [row.userId, parseFloat(row.total) || 0]));
  }

  async getTotalMonthlyCreditUsageForApiKey(
    organizationId: UUID,
    apiKeyId: UUID,
    monthStart: Date,
  ): Promise<number> {
    const result = await this.usageRepository
      .createQueryBuilder('usage')
      .select('COALESCE(SUM(usage.creditsConsumed), 0)', 'total')
      .where('usage.organizationId = :organizationId', { organizationId })
      .andWhere('usage.apiKeyId = :apiKeyId', { apiKeyId })
      .andWhere('usage.createdAt >= :monthStart', { monthStart })
      .getRawOne<{ total: string }>();

    return parseFloat(result?.total ?? '0') || 0;
  }

  async getMonthlyCreditUsagePerApiKey(
    organizationId: UUID,
    apiKeyIds: UUID[],
    monthStart: Date,
  ): Promise<Map<UUID, number>> {
    if (apiKeyIds.length === 0) {
      return new Map();
    }

    const rows = await this.usageRepository
      .createQueryBuilder('usage')
      .select('usage.apiKeyId', 'apiKeyId')
      .addSelect('COALESCE(SUM(usage.creditsConsumed), 0)', 'total')
      .where('usage.organizationId = :organizationId', { organizationId })
      .andWhere('usage.apiKeyId IN (:...apiKeyIds)', { apiKeyIds })
      .andWhere('usage.createdAt >= :monthStart', { monthStart })
      .groupBy('usage.apiKeyId')
      .getRawMany<{ apiKeyId: UUID; total: string }>();

    return new Map(
      rows.map((row) => [row.apiKeyId, parseFloat(row.total) || 0]),
    );
  }

  private mapUsageRow(row: {
    credits?: string | null;
    requests?: string | null;
    lastActivity?: Date | string | null;
  }): { credits: number; requests: number; lastActivity: Date | null } {
    return {
      credits: row.credits ? Math.round(parseFloat(row.credits)) : 0,
      requests: row.requests ? parseInt(row.requests, 10) : 0,
      lastActivity: row.lastActivity ? new Date(row.lastActivity) : null,
    };
  }

  private mapSortFieldForUsers(sortBy: string): string {
    switch (sortBy) {
      case 'credits':
        return 'COALESCE(SUM(usage.creditsConsumed), 0)';
      case 'requests':
        return 'COUNT(usage.id)';
      case 'lastActivity':
        return 'MAX(usage.createdAt)';
      case 'userName':
        return 'user.name';
      default:
        return 'COALESCE(SUM(usage.creditsConsumed), 0)';
    }
  }
}
