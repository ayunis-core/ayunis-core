import type { Repository } from 'typeorm';
import type { UUID } from 'crypto';
import type { UsageRecord } from 'src/domain/usage/infrastructure/persistence/local-usage/schema/usage.record';
import type { ProviderStatsRow } from './usage-query.types';

export interface GetProviderStatsParams {
  usageRepository: Repository<UsageRecord>;
  organizationId: UUID;
  startDate?: Date;
  endDate?: Date;
  provider?: string;
  modelName?: string;
}

export async function getProviderStats(
  params: GetProviderStatsParams,
): Promise<ProviderStatsRow[]> {
  const {
    usageRepository,
    organizationId,
    startDate,
    endDate,
    provider,
    modelName,
  } = params;
  const qb = usageRepository
    .createQueryBuilder('usage')
    .select('usage.provider', 'provider')
    .addSelect('COALESCE(SUM(usage.creditsConsumed), 0)', 'credits')
    .addSelect('COUNT(*)', 'requests')
    .where('usage.organizationId = :orgId', { orgId: organizationId });

  if (startDate) {
    qb.andWhere('usage.createdAt >= :startDate', { startDate });
  }
  if (endDate) {
    qb.andWhere('usage.createdAt < :endDate', { endDate });
  }
  if (provider) {
    qb.andWhere('usage.provider = :provider', { provider });
  }
  if (modelName) {
    qb.andWhere('usage.modelName = :modelName', { modelName });
  }

  return await qb.groupBy('usage.provider').getRawMany<ProviderStatsRow>();
}
