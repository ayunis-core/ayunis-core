import type { Repository } from 'typeorm';
import type { UUID } from 'crypto';
import type { UsageRecord } from 'src/domain/usage/infrastructure/persistence/local-usage/schema/usage.record';
import type { CategoryTimeSeriesRow } from './usage-query.types';

export interface GetCategoryTimeSeriesParams {
  usageRepository: Repository<UsageRecord>;
  organizationId: UUID;
  startDate?: Date;
  endDate?: Date;
}

export async function getCategoryTimeSeries(
  params: GetCategoryTimeSeriesParams,
): Promise<CategoryTimeSeriesRow[]> {
  const { usageRepository, organizationId, startDate, endDate } = params;
  const qb = usageRepository
    .createQueryBuilder('usage')
    // A 'YYYY-MM-DD' string parses as UTC midnight; a DATE column would be
    // parsed as local midnight and shift the day with the server's time zone.
    .select("TO_CHAR(DATE(usage.createdAt), 'YYYY-MM-DD')", 'date')
    .addSelect('usage.category', 'category')
    .addSelect('COALESCE(SUM(usage.creditsConsumed), 0)', 'credits')
    .addSelect('COUNT(*)', 'requests')
    .where('usage.organizationId = :orgId', { orgId: organizationId });

  if (startDate) {
    qb.andWhere('usage.createdAt >= :startDate', { startDate });
  }
  if (endDate) {
    qb.andWhere('usage.createdAt < :endDate', { endDate });
  }

  return await qb
    .groupBy('DATE(usage.createdAt)')
    .addGroupBy('usage.category')
    .orderBy('DATE(usage.createdAt)', 'ASC')
    .getRawMany<CategoryTimeSeriesRow>();
}
