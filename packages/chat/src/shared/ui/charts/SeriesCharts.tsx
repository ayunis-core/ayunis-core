import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@ayunis/ui/components/chart';
import { cn } from '@ayunis/ui/lib/cn';
import { ChartCard, type ChartFrameProps } from './ChartCard';
import { chartColor, chartConfig, chartKey } from './chart-keys';
import { useStableData } from './use-stable-data';
import { XAxisTick } from './XAxisTick';

export interface ChartSeries {
  readonly label: string;
  /** One per category; a missing one leaves a gap. */
  readonly values: readonly (number | null)[];
}

export interface SeriesChartProps extends ChartFrameProps {
  readonly categories: readonly string[];
  readonly series: readonly ChartSeries[];
}

/** With more categories, the chart gets as wide as they need. */
const FITTING_CATEGORIES = 10;
const CATEGORY_WIDTH = 70;
const NARROW_CATEGORY_WIDTH = 45;
const AXIS_WIDTH = 110;
const MAX_TICK_CHARS = 12;
const MARGIN = { top: 20, right: 30, left: 20, bottom: 50 };

export function BarChartCard({
  categories,
  series,
  ...frame
}: SeriesChartProps) {
  const { data, card, xAxis, legend } = useSeriesChart(
    categories,
    series,
    frame,
  );
  return (
    <ChartCard {...frame} {...card}>
      <BarChart data={data} margin={MARGIN} aria-label={frame.plainTitle}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis {...xAxis} className="text-xs" />
        <YAxis className="text-xs" />
        <ChartTooltip content={<ChartTooltipContent />} />
        {series.length > 1 && legend}
        {series.map(({ label }, index) => (
          <Bar
            key={chartKey(index)}
            dataKey={chartKey(index)}
            name={label}
            fill={chartColor(index)}
            radius={[4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ChartCard>
  );
}

export function LineChartCard({
  categories,
  series,
  ...frame
}: SeriesChartProps) {
  const { data, card, xAxis, legend } = useSeriesChart(
    categories,
    series,
    frame,
  );
  return (
    <ChartCard {...frame} {...card}>
      <LineChart data={data} margin={MARGIN} aria-label={frame.plainTitle}>
        <CartesianGrid />
        <XAxis {...xAxis} />
        <YAxis />
        <ChartTooltip content={<ChartTooltipContent />} />
        {series.length > 1 && legend}
        {series.map(({ label }, index) => (
          <Line
            key={chartKey(index)}
            type="monotone"
            dataKey={chartKey(index)}
            name={label}
            stroke={chartColor(index)}
            strokeWidth={2}
            dot={{ fill: chartColor(index), r: 4 }}
            activeDot={{ r: 6 }}
          />
        ))}
      </LineChart>
    </ChartCard>
  );
}

function useSeriesChart(
  categories: readonly string[],
  series: readonly ChartSeries[],
  { fluid }: ChartFrameProps,
) {
  const data = useStableData(toRows(categories, series));
  const isWide = categories.length > FITTING_CATEGORIES;
  return {
    data,
    card: {
      config: chartConfig(series.map(({ label }) => label)),
      labelsWidth: labelsWidth(categories.length, fluid),
    },
    xAxis: {
      dataKey: 'name',
      interval: 0,
      tick: <XAxisTick maxChars={MAX_TICK_CHARS} doTruncate={isWide} />,
    },
    legend: (
      <ChartLegend
        content={
          <ChartLegendContent
            className={cn('pt-0 pb-3', fluid && 'flex-wrap')}
          />
        }
        position="top"
      />
    ),
  } as const;
}

function labelsWidth(categories: number, fluid = false): number | undefined {
  if (categories > FITTING_CATEGORIES) return categories * CATEGORY_WIDTH;
  return fluid ? AXIS_WIDTH + categories * NARROW_CATEGORY_WIDTH : undefined;
}

/** A row per category with the value of each series. */
function toRows(
  categories: readonly string[],
  series: readonly ChartSeries[],
): Record<string, string | number | undefined>[] {
  return categories.map((name, row) => ({
    name,
    ...Object.fromEntries(
      series.map(({ values }, index) => [
        chartKey(index),
        values.at(row) ?? undefined,
      ]),
    ),
  }));
}
