import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, BarChart3 } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@ayunis/ui/components/empty';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import type { CategoryUsageResponseDto } from '@ayunis/api-client/schemas';
import { buildCategoryChartData } from '@/widgets/category-usage-chart/lib/buildCategoryChartData';
import { CategoryUsageCard } from './CategoryUsageCard';
import { CategoryUsageChart } from './CategoryUsageChart';

interface CategoryUsageWidgetProps {
  data: CategoryUsageResponseDto | undefined;
  isLoading: boolean;
  error: unknown;
}

export function CategoryUsageWidget({
  data,
  isLoading,
  error,
}: Readonly<CategoryUsageWidgetProps>) {
  const { t } = useTranslation('admin-settings-usage');
  const chart = useMemo(
    () =>
      buildCategoryChartData(data, (category) => t(`categories.${category}`)),
    [data, t],
  );

  if (isLoading) {
    return (
      <CategoryUsageCard>
        <Skeleton className="h-64 w-full" />
      </CategoryUsageCard>
    );
  }
  if (error) {
    return (
      <CategoryUsageCard>
        <Empty data-testid="usage-categories-error">
          <EmptyMedia variant="icon">
            <AlertCircle className="text-destructive" />
          </EmptyMedia>
          <EmptyHeader>
            <EmptyTitle>{t('charts.errorTitle')}</EmptyTitle>
            <EmptyDescription>
              {error instanceof Error
                ? error.message
                : t('charts.errorUnknown')}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </CategoryUsageCard>
    );
  }
  if (chart.chartData.length === 0) {
    return (
      <CategoryUsageCard>
        <Empty data-testid="usage-categories-empty">
          <EmptyMedia variant="icon">
            <BarChart3 className="text-muted-foreground" />
          </EmptyMedia>
          <EmptyHeader>
            <EmptyTitle>{t('charts.noData')}</EmptyTitle>
            <EmptyDescription>{t('charts.noDataDescription')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </CategoryUsageCard>
    );
  }
  return (
    <CategoryUsageCard>
      <CategoryUsageChart {...chart} />
    </CategoryUsageCard>
  );
}
