import type { CSSProperties } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '@ayunis/ui/lib/cn';
import type { DataResult } from '../data/store';
import { DataPlaceholder } from '../kit/data-state';
import { CHART_COLORS, slideColor } from './design';
import { placementStyle, type Placement } from './placement';

export type SlideChartType =
  'bar' | 'column' | 'line' | 'area' | 'pie' | 'doughnut';

export interface SlideChartSeries {
  /** The row field with the values. */
  readonly key: string;
  readonly label?: string;
  /** Design colour name or CSS colour; defaults to the chart palette. */
  readonly color?: string;
}

type Row = Readonly<Record<string, unknown>>;

export interface SlideChartProps extends Placement {
  /** `bar` runs horizontally, `column` vertically. */
  readonly type: SlideChartType;
  /** Rows, or a `useData` result. */
  readonly data: readonly Row[] | DataResult;
  /** The row field with the category names. */
  readonly category: string;
  /** Value fields; pie and doughnut use the first. */
  readonly series: readonly (string | SlideChartSeries)[];
  readonly stacked?: boolean;
  /** Defaults to on for pie and doughnut and for more than one series. */
  readonly legend?: boolean;
  /** Writes each value next to its bar, point or slice. */
  readonly labels?: boolean;
  readonly className?: string;
  readonly style?: CSSProperties;
}

interface Series {
  readonly key: string;
  readonly label: string;
  readonly color: string;
}

interface ChartInput {
  readonly type: SlideChartType;
  readonly rows: readonly Row[];
  readonly category: string;
  readonly series: readonly Series[];
  readonly stacked: boolean;
  readonly legend: boolean;
  readonly labels: boolean;
}

const CHART_STYLE: CSSProperties = { width: '100%', height: '100%' };
const TICK = {
  fill: 'var(--slide-muted)',
  fontSize: 'var(--slide-small-size)',
};
const LEGEND_STYLE: CSSProperties = { fontSize: 'var(--slide-small-size)' };
const LABEL_STYLE = {
  fill: 'var(--slide-text)',
  fontSize: 'var(--slide-small-size)',
};

function paletteColor(index: number): string {
  return slideColor(CHART_COLORS[index % CHART_COLORS.length]);
}

function toSeries(series: SlideChartProps['series']): Series[] {
  return series.map((entry, index) => {
    const { key, label, color } =
      typeof entry === 'string' ? { key: entry } : entry;
    return {
      key,
      label: label ?? key,
      color: color ? slideColor(color) : paletteColor(index),
    };
  });
}

const LABEL_POSITIONS = {
  bar: 'right',
  column: 'top',
  line: 'top',
  area: 'top',
} as const;

function valueLabels({ type, stacked, labels }: ChartInput, key: string) {
  if (!labels || !(type in LABEL_POSITIONS)) return null;
  const position = stacked
    ? 'center'
    : LABEL_POSITIONS[type as keyof typeof LABEL_POSITIONS];
  return <LabelList dataKey={key} position={position} style={LABEL_STYLE} />;
}

function seriesElement(input: ChartInput, { key, label, color }: Series) {
  const { type, stacked } = input;
  const common = { key, dataKey: key, name: label, isAnimationActive: false };
  if (type === 'line') {
    return (
      <Line {...common} type="linear" stroke={color} strokeWidth={4}>
        {valueLabels(input, key)}
      </Line>
    );
  }
  const stackId = stacked ? 'stack' : undefined;
  if (type === 'area') {
    return (
      <Area
        {...common}
        type="linear"
        stroke={color}
        fill={color}
        fillOpacity={0.35}
        stackId={stackId}
      >
        {valueLabels(input, key)}
      </Area>
    );
  }
  return (
    <Bar {...common} fill={color} stackId={stackId}>
      {valueLabels(input, key)}
    </Bar>
  );
}

const CARTESIAN_CHARTS = {
  bar: BarChart,
  column: BarChart,
  line: LineChart,
  area: AreaChart,
} as const;

function CartesianSlideChart(input: ChartInput) {
  const { type, rows, category, series, legend } = input;
  const horizontal = type === 'bar';
  const Chart = CARTESIAN_CHARTS[type as keyof typeof CARTESIAN_CHARTS];
  return (
    <Chart
      data={[...rows]}
      layout={horizontal ? 'vertical' : 'horizontal'}
      responsive
      style={CHART_STYLE}
      margin={{ top: 24, right: 32, bottom: 8, left: 8 }}
    >
      <CartesianGrid
        stroke="var(--slide-border)"
        vertical={horizontal}
        horizontal={!horizontal}
      />
      {horizontal ? (
        <>
          <XAxis type="number" tick={TICK} />
          <YAxis type="category" dataKey={category} tick={TICK} width="auto" />
        </>
      ) : (
        <>
          <XAxis dataKey={category} tick={TICK} />
          <YAxis tick={TICK} width="auto" />
        </>
      )}
      {legend && <Legend wrapperStyle={LEGEND_STYLE} />}
      {series.map((entry) => seriesElement(input, entry))}
    </Chart>
  );
}

/** Each slice takes its colour from its row's `fill`. */
function PieSlideChart({
  type,
  rows,
  category,
  series,
  legend,
  labels,
}: ChartInput) {
  const [first] = series;
  const slices = rows.map((row, index) => ({
    ...row,
    fill: paletteColor(index),
  }));
  return (
    <PieChart responsive style={CHART_STYLE}>
      {first && (
        <Pie
          data={slices}
          dataKey={first.key}
          nameKey={category}
          innerRadius={type === 'doughnut' ? '55%' : 0}
          outerRadius="80%"
          label={labels ? LABEL_STYLE : false}
          isAnimationActive={false}
        />
      )}
      {legend && <Legend wrapperStyle={LEGEND_STYLE} />}
    </PieChart>
  );
}

function isDataResult(data: SlideChartProps['data']): data is DataResult {
  return !Array.isArray(data);
}

/** A chart in the deck's design that the PowerPoint export can rebuild natively. */
export function SlideChart({
  type,
  data,
  category,
  series,
  stacked = false,
  legend,
  labels = false,
  className,
  style,
  ...placement
}: SlideChartProps) {
  const boxStyle = { ...placementStyle(placement), ...style };
  if (isDataResult(data) && data.status !== 'ready') {
    return (
      <div className={className} style={boxStyle}>
        <DataPlaceholder status={data.status} className="h-full" />
      </div>
    );
  }
  const pie = type === 'pie' || type === 'doughnut';
  const input: ChartInput = {
    type,
    rows: isDataResult(data) ? data.rows : data,
    category,
    series: toSeries(series),
    stacked,
    legend: legend ?? (pie || series.length > 1),
    labels,
  };
  return (
    <div
      data-slide-chart={type}
      className={cn('ayunis-slide-chart', className)}
      style={boxStyle}
    >
      {pie ? <PieSlideChart {...input} /> : <CartesianSlideChart {...input} />}
    </div>
  );
}
