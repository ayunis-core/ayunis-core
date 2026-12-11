import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { ProviderUsage } from 'src/domain/usage/domain/provider-usage.entity';
import { TimeSeriesPoint } from 'src/domain/usage/domain/time-series-point.entity';
import { ModelDistribution } from 'src/domain/usage/domain/model-distribution.entity';
import { ApiKeyUsageItem } from 'src/domain/usage/domain/api-key-usage-item.entity';
import { CategoryUsage } from 'src/domain/usage/domain/category-usage.entity';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type {
  ApiKeyUsageRow,
  CategoryTimeSeriesRow,
  ModelStatsRow,
  ProviderStatsRow,
  TimeSeriesRow,
  TopModelRow,
} from 'src/domain/usage/infrastructure/persistence/local-usage/queries/usage-query.types';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';

@Injectable()
export class UsageQueryMapper {
  mapTimeSeriesRows(rows: TimeSeriesRow[]): TimeSeriesPoint[] {
    return rows.map(
      (point) =>
        new TimeSeriesPoint({
          date: new Date(point.date),
          credits: Number(point.credits) || 0,
          requests: parseInt(point.requests, 10),
        }),
    );
  }

  mapProviderRow(
    row: ProviderStatsRow,
    totalCredits: number,
    timeSeries?: TimeSeriesPoint[],
  ): ProviderUsage {
    const credits = Number(row.credits) || 0;
    const requests = parseInt(row.requests, 10);
    const percentage = totalCredits > 0 ? (credits / totalCredits) * 100 : 0;
    return new ProviderUsage({
      provider: row.provider as ModelProvider,
      credits,
      requests,
      percentage,
      timeSeriesData: timeSeries ?? [],
    });
  }

  mapModelStatsToDistribution(rows: ModelStatsRow[]): {
    totalCredits: number;
    items: ModelDistribution[];
  } {
    const totalCredits = rows.reduce(
      (sum, r) => sum + (Number(r.credits) || 0),
      0,
    );
    const items: ModelDistribution[] = rows.map((r) => {
      const credits = Number(r.credits) || 0;
      const requests = parseInt(r.requests, 10);
      const percentage = totalCredits > 0 ? (credits / totalCredits) * 100 : 0;
      return new ModelDistribution({
        modelName: r.modelName,
        displayName: toModelLabel(r.provider, r.modelName),
        provider: r.provider,
        credits,
        requests,
        percentage,
      });
    });
    return { totalCredits, items };
  }

  mapTopModelRows(rows: TopModelRow[]): string[] {
    return rows.map((m) => toModelLabel(m.provider, m.modelName));
  }

  /** Every category is present, with zero credits when it has no entries. */
  mapCategoryTimeSeriesRows(rows: CategoryTimeSeriesRow[]): CategoryUsage[] {
    return Object.values(UsageCategory).map((category) => {
      const timeSeriesData = this.mapTimeSeriesRows(
        rows.filter((row) => row.category === category),
      );
      return new CategoryUsage({
        category,
        credits: timeSeriesData.reduce((sum, point) => sum + point.credits, 0),
        timeSeriesData,
      });
    });
  }

  mapApiKeyUsageRow(row: ApiKeyUsageRow): ApiKeyUsageItem {
    const requests = parseInt(row.requests, 10);
    const pricedRequests = parseInt(row.pricedRequests, 10);
    return new ApiKeyUsageItem({
      apiKeyId: row.apiKeyId as UUID,
      name: row.name,
      revokedAt: toDateOrNull(row.revokedAt),
      expiresAt: toDateOrNull(row.expiresAt),
      inputTokens: Number(row.inputTokens),
      outputTokens: Number(row.outputTokens),
      totalTokens: Number(row.totalTokens),
      requests,
      credits: toCredits(row.credits, requests, pricedRequests),
      unpricedRequests: requests - pricedRequests,
      lastUsedAt: toDateOrNull(row.lastUsedAt),
    });
  }
}

/** The same model name can exist under several providers. */
function toModelLabel(provider: ModelProvider, modelName: string): string {
  return `${modelName} (${provider})`;
}

function toDateOrNull(value: ApiKeyUsageRow['revokedAt']): Date | null {
  return value === null ? null : new Date(value);
}

function toCredits(
  credits: string | null,
  requests: number,
  pricedRequests: number,
): number | null {
  if (requests === 0) return 0;
  if (pricedRequests === 0) return null;
  return Number(credits);
}
