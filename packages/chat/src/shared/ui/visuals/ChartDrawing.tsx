import type { ChartType } from '@ayunis/visual-answers';
import {
  BarChartCard,
  LineChartCard,
  PieChartCard,
  type ChartFrameProps,
} from '#/shared/ui/charts/index.ts';
import type { ChartContent } from './chart-content';

interface ChartDrawingProps extends ChartFrameProps {
  readonly type: ChartType;
  readonly content: ChartContent;
}

/** Loaded with an answer's first chart, as the chart library is large. */
export default function ChartDrawing({
  type,
  content: { categories, series },
  ...frame
}: ChartDrawingProps) {
  if (type === 'pie') {
    const slices = series[0].values.flatMap((value, index) =>
      value === null ? [] : [{ label: categories[index], value }],
    );
    return <PieChartCard {...frame} slices={slices} />;
  }
  const Chart = type === 'line' ? LineChartCard : BarChartCard;
  return <Chart {...frame} categories={categories} series={series} />;
}
