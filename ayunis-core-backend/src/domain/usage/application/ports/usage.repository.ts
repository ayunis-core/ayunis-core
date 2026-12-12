import type { UUID } from 'crypto';
import type { Usage } from 'src/domain/usage/domain/usage.entity';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { Paginated } from 'src/common/pagination';
import { UsageStats } from 'src/domain/usage/domain/usage-stats.entity';
import { ProviderUsage } from 'src/domain/usage/domain/provider-usage.entity';
import { TimeSeriesPoint } from 'src/domain/usage/domain/time-series-point.entity';
import { ModelDistribution } from 'src/domain/usage/domain/model-distribution.entity';
import { UserUsageItem } from 'src/domain/usage/domain/user-usage-item.entity';
import { ApiKeyUsageItem } from 'src/domain/usage/domain/api-key-usage-item.entity';
import { CategoryUsage } from 'src/domain/usage/domain/category-usage.entity';
export {
  CategoryUsage,
  UsageStats,
  ProviderUsage,
  TimeSeriesPoint,
  ModelDistribution,
  UserUsageItem,
  ApiKeyUsageItem,
};

interface UsageDateRangeParams {
  organizationId: UUID;
  startDate?: Date;
  endDate?: Date;
}

interface ProviderModelFilterParams {
  provider?: ModelProvider;
  modelName?: string;
}

export interface ProviderUsageParams
  extends UsageDateRangeParams, ProviderModelFilterParams {
  includeTimeSeriesData: boolean;
}

export interface ModelDistributionParams
  extends UsageDateRangeParams, ProviderModelFilterParams {
  maxModels: number;
}

export interface UserUsageParams extends UsageDateRangeParams {
  limit: number;
  offset: number;
  searchTerm?: string;
  sortBy: 'credits' | 'requests' | 'lastActivity' | 'userName';
  sortOrder: 'asc' | 'desc';
}

export type UsageStatsParams = UsageDateRangeParams;

export type CategoryUsageParams = UsageDateRangeParams;

export type ApiKeyUsageParams = UsageDateRangeParams;

export interface UserUsageResult {
  users: Paginated<UserUsageItem>;
  totalCredits: number;
}

export interface OrganizationCreditTotal {
  organizationId: UUID;
  creditsConsumed: number;
}

export abstract class UsageRepository {
  abstract save(usage: Usage): Promise<void>;
  abstract saveBatch(usages: Usage[]): Promise<void>;
  abstract anonymiseOrganization(
    organizationId: UUID,
    anonymousOrganizationId: UUID,
  ): Promise<number>;
  abstract findByOrganization(
    organizationId: UUID,
    startDate?: Date,
    endDate?: Date,
  ): Promise<Usage[]>;
  abstract findByUser(
    userId: UUID,
    startDate?: Date,
    endDate?: Date,
  ): Promise<Usage[]>;
  abstract getProviderUsage(
    params: ProviderUsageParams,
  ): Promise<ProviderUsage[]>;
  abstract getModelDistribution(
    params: ModelDistributionParams,
  ): Promise<ModelDistribution[]>;
  abstract getCategoryUsage(
    params: CategoryUsageParams,
  ): Promise<CategoryUsage[]>;
  abstract getUserUsage(params: UserUsageParams): Promise<UserUsageResult>;
  abstract getApiKeyUsage(
    params: ApiKeyUsageParams,
  ): Promise<ApiKeyUsageItem[]>;
  abstract getUsageStats(params: UsageStatsParams): Promise<UsageStats>;
  abstract getUsageCount(
    organizationId: UUID,
    startDate?: Date,
    endDate?: Date,
  ): Promise<number>;

  /** Credits the organization consumed from `from`, before `until` when set. */
  abstract getCreditsConsumed(
    organizationId: UUID,
    from: Date,
    until?: Date,
  ): Promise<number>;

  abstract getCreditTotalsByOrganization(
    startDate: Date,
    endDate: Date,
  ): Promise<OrganizationCreditTotal[]>;

  abstract getTotalMonthlyCreditUsageForUser(
    organizationId: UUID,
    userId: UUID,
    monthStart: Date,
  ): Promise<number>;

  abstract getMonthlyCreditUsagePerUser(
    organizationId: UUID,
    userIds: UUID[],
    monthStart: Date,
  ): Promise<Map<UUID, number>>;

  abstract getTotalMonthlyCreditUsageForApiKey(
    organizationId: UUID,
    apiKeyId: UUID,
    monthStart: Date,
  ): Promise<number>;

  abstract getMonthlyCreditUsagePerApiKey(
    organizationId: UUID,
    apiKeyIds: UUID[],
    monthStart: Date,
  ): Promise<Map<UUID, number>>;
}
