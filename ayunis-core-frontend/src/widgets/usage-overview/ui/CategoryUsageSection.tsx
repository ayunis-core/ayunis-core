import { CategoryUsageWidget } from '@/widgets/category-usage-chart';
import type { UsageOverviewHooks } from '@/widgets/usage-overview/model/types';

interface CategoryUsageSectionProps {
  useCategoryUsage: NonNullable<UsageOverviewHooks['useCategoryUsage']>;
  startDate: string;
  endDate: string;
}

export function CategoryUsageSection({
  useCategoryUsage,
  startDate,
  endDate,
}: Readonly<CategoryUsageSectionProps>) {
  const { data, isLoading, error } = useCategoryUsage({ startDate, endDate });

  return (
    <CategoryUsageWidget data={data} isLoading={isLoading} error={error} />
  );
}
