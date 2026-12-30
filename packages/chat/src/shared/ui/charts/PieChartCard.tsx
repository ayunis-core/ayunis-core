import { Pie, PieChart } from 'recharts';
import {
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@ayunis/ui/components/chart';
import { ChartCard, type ChartFrameProps } from './ChartCard';
import { chartColor, chartConfig, chartKey } from './chart-keys';
import { useStableData } from './use-stable-data';

export interface PieSlice {
  readonly label: string;
  readonly value: number;
}

export interface PieChartProps extends ChartFrameProps {
  readonly slices: readonly PieSlice[];
}

export function PieChartCard({ slices, ...frame }: PieChartProps) {
  const total = slices.reduce((sum, { value }) => sum + value, 0);
  const withShare = ({ label, value }: PieSlice) =>
    `${label}: ${((value / total) * 100).toFixed(0)}%`;
  // Labels around the ring don't fit a narrow card.
  const names = slices.map((slice) =>
    frame.fluid ? withShare(slice) : slice.label,
  );
  const data = useStableData(
    slices.map(({ value }, index) => ({
      name: names[index],
      value,
      key: chartKey(index),
      fill: chartColor(index),
    })),
  );
  return (
    <ChartCard {...frame} config={chartConfig(names)}>
      <PieChart aria-label={frame.plainTitle}>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          labelLine={false}
          label={
            !frame.fluid &&
            (({ name, percent }) =>
              `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`)
          }
          outerRadius={100}
          innerRadius={80}
          dataKey="value"
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend
          content={
            <ChartLegendContent
              nameKey="key"
              className={frame.fluid ? 'flex-wrap' : undefined}
            />
          }
        />
      </PieChart>
    </ChartCard>
  );
}
