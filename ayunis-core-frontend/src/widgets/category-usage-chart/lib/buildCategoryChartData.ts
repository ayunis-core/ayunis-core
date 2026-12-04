import type { ChartConfig } from '@ayunis/ui/components/chart';
import {
  UsageCategory,
  type CategoryUsageResponseDto,
} from '@ayunis/api-client/schemas';

export const CATEGORY_ORDER: UsageCategory[] = [
  UsageCategory.chat,
  UsageCategory.recordings,
  UsageCategory.document_processing,
  UsageCategory.api,
];

const CATEGORY_COLORS: Record<UsageCategory, string> = {
  chat: 'var(--chart-1)',
  recordings: 'var(--chart-2)',
  document_processing: 'var(--chart-3)',
  api: 'var(--chart-4)',
};

export interface CategoryTotal {
  category: UsageCategory;
  credits: number;
  color: string;
}

export interface CategoryChartData {
  totals: CategoryTotal[];
  chartData: Array<Record<string, string | number>>;
  chartConfig: ChartConfig;
}

export function buildCategoryChartData(
  data: CategoryUsageResponseDto | undefined,
  labelOf: (category: UsageCategory) => string,
): CategoryChartData {
  const creditsByCategory = new Map(
    (data?.categories ?? []).map((entry) => [entry.category, entry.credits]),
  );
  const totals = CATEGORY_ORDER.map((category) => ({
    category,
    credits: creditsByCategory.get(category) ?? 0,
    color: CATEGORY_COLORS[category],
  }));
  const chartData = (data?.timeSeries ?? []).map((row) => ({
    date: row.date,
    ...row.values,
  }));
  const chartConfig: ChartConfig = Object.fromEntries(
    CATEGORY_ORDER.map((category) => [
      category,
      { label: labelOf(category), color: CATEGORY_COLORS[category] },
    ]),
  );
  return { totals, chartData, chartConfig };
}
