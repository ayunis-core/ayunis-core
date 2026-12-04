import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@ayunis/ui/components/chart';
import type { CategoryChartData } from '@/widgets/category-usage-chart/lib/buildCategoryChartData';

export function CategoryUsageChart({
  totals,
  chartData,
  chartConfig,
}: Readonly<CategoryChartData>) {
  const { t, i18n } = useTranslation('admin-settings-usage');
  // Days are UTC days; formatting them in the browser's zone would shift them.
  const formatDay = (value: unknown) =>
    new Date(String(value)).toLocaleDateString(i18n.language, {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  const formatCredits = (value: number) =>
    new Intl.NumberFormat(i18n.language, {
      notation: 'compact',
      maximumFractionDigits: 1,
      compactDisplay: 'short',
    }).format(value);

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {totals.map(({ category, credits, color }) => (
          <div
            key={category}
            data-testid={`usage-category-${category}`}
            className="min-w-0 space-y-1"
          >
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <span
                className="size-2.5 shrink-0 rounded-[2px]"
                style={{ backgroundColor: color }}
              />
              <span className="truncate">{t(`categories.${category}`)}</span>
            </dt>
            <dd
              data-testid="usage-category-credits"
              className="text-xl font-semibold"
            >
              {formatCredits(credits)}
            </dd>
          </div>
        ))}
      </dl>

      <ChartContainer config={chartConfig} className="aspect-[2.4/1] w-full">
        <BarChart data={chartData}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={32}
            tickFormatter={formatDay}
          />
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent labelFormatter={formatDay} indicator="dot" />
            }
          />
          {totals.map(({ category }) => (
            <Bar
              key={category}
              dataKey={category}
              stackId="credits"
              fill={`var(--color-${category})`}
            />
          ))}
        </BarChart>
      </ChartContainer>
    </div>
  );
}
