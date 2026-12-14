import { Injectable } from '@nestjs/common';
import type { CategoryUsage } from 'src/domain/usage/domain/category-usage.entity';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type {
  CategoryTimeSeriesRowDto,
  CategoryUsageResponseDto,
} from 'src/domain/usage/presenters/http/dtos/category-usage-response.dto';

type CreditsByCategory = Record<UsageCategory, number>;

@Injectable()
export class CategoryUsageResponseDtoMapper {
  toDto(categoryUsage: CategoryUsage[]): CategoryUsageResponseDto {
    return {
      categories: categoryUsage.map(({ category, credits }) => ({
        category,
        credits,
      })),
      timeSeries: this.toTimeSeries(categoryUsage),
    };
  }

  private toTimeSeries(
    categoryUsage: CategoryUsage[],
  ): CategoryTimeSeriesRowDto[] {
    const creditsByDate = new Map<string, CreditsByCategory>();
    for (const { category, timeSeriesData } of categoryUsage) {
      for (const point of timeSeriesData) {
        const iso = point.date.toISOString();
        const credits = creditsByDate.get(iso) ?? noCredits();
        credits[category] += point.credits;
        creditsByDate.set(iso, credits);
      }
    }
    return Array.from(creditsByDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([iso, credits]) => ({
        date: new Date(iso),
        values: {
          chat: credits[UsageCategory.CHAT],
          recordings: credits[UsageCategory.RECORDINGS],
          document_processing: credits[UsageCategory.DOCUMENT_PROCESSING],
          api: credits[UsageCategory.API],
        },
      }));
  }
}

function noCredits(): CreditsByCategory {
  return {
    [UsageCategory.CHAT]: 0,
    [UsageCategory.RECORDINGS]: 0,
    [UsageCategory.DOCUMENT_PROCESSING]: 0,
    [UsageCategory.API]: 0,
  };
}
