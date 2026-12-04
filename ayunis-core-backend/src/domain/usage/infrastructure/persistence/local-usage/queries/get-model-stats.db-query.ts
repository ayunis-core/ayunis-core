import type { Repository } from 'typeorm';
import type { UUID } from 'crypto';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { UsageRecord } from 'src/domain/usage/infrastructure/persistence/local-usage/schema/usage.record';
import type { ModelStatsRow } from './usage-query.types';

export interface GetModelStatsParams {
  usageRepository: Repository<UsageRecord>;
  organizationId: UUID;
  startDate?: Date;
  endDate?: Date;
  provider?: ModelProvider;
  modelName?: string;
}

export async function getModelStats(
  params: GetModelStatsParams,
): Promise<ModelStatsRow[]> {
  const { usageRepository, organizationId, startDate, endDate } = params;
  const qb = usageRepository
    .createQueryBuilder('usage')
    .select('usage.provider', 'provider')
    .addSelect('usage.modelName', 'modelName')
    .addSelect('COALESCE(SUM(usage.creditsConsumed), 0)', 'credits')
    .addSelect('COUNT(*)', 'requests')
    .where('usage.organizationId = :orgId', { orgId: organizationId });

  if (startDate) {
    qb.andWhere('usage.createdAt >= :startDate', { startDate });
  }
  if (endDate) {
    qb.andWhere('usage.createdAt < :endDate', { endDate });
  }
  if (params.provider) {
    qb.andWhere('usage.provider = :provider', { provider: params.provider });
  }
  if (params.modelName) {
    qb.andWhere('usage.modelName = :modelName', {
      modelName: params.modelName,
    });
  }

  return await qb
    .groupBy('usage.provider, usage.modelName')
    .orderBy('SUM(usage.creditsConsumed)', 'DESC')
    .getRawMany<ModelStatsRow>();
}
