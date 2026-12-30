import type { ChartConfig } from '@ayunis/ui/components/chart';

const CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
];

/**
 * A series' or slice's key in the chart's data and its CSS variable. By
 * position, as labels may repeat or hold only characters CSS names can't.
 */
export function chartKey(index: number): string {
  return `item-${index}`;
}

export function chartColor(index: number): string {
  return `var(--color-${chartKey(index)})`;
}

export function chartConfig(labels: readonly string[]): ChartConfig {
  return Object.fromEntries(
    labels.map((label, index) => [
      chartKey(index),
      { label, color: CHART_COLORS[index % CHART_COLORS.length] },
    ]),
  );
}
