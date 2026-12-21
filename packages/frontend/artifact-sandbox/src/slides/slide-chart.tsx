import type { CSSProperties } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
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
import {
  registerChart,
  type ChartInput,
  type ChartRow,
  type ChartSeries,
  type SlideChartType,
} from './chart-registry';
import { yAxisWidth } from './axis-width';
import { ChartLegend } from './chart-legend';
import { chartPaletteColor, slideColor } from './design';
import { placementStyle, type Placement } from './placement';

export interface SlideChartSeries {
  /** The row field with the values. */
  readonly key: string;
  readonly label?: string;
  /** Design colour name or CSS colour; defaults to the chart palette. */
  readonly color?: string;
}

export interface SlideChartProps extends Placement {
  /** `bar` runs horizontally, `column` vertically. */
  readonly type: SlideChartType;
  /** Rows, or a `useData` result. */
  readonly data: readonly ChartRow[] | DataResult;
  /** The row field with the category names. */
  readonly category: string;
  /** Value fields; pie and doughnut use the first. */
  readonly series: readonly (string | SlideChartSeries)[];
  readonly stacked?: boolean;
  /** Defaults to on for pie and doughnut and for more than one series. */
  readonly legend?: boolean;
  /** Writes each value next to its bar, point or slice. */
  readonly labels?: boolean;
  /** The title along the category axis; not for pie and doughnut. */
  readonly categoryTitle?: string;
  /** The title along the value axis; not for pie and doughnut. */
  readonly valueTitle?: string;
  readonly className?: string;
  readonly style?: CSSProperties;
}

const CHART_STYLE: CSSProperties = { width: '100%', height: '100%' };
const TICK = {
  fill: 'var(--slide-muted)',
  fontSize: 'var(--slide-small-size)',
};
const LABEL_STYLE = {
  fill: 'var(--slide-text)',
  fontSize: 'var(--slide-small-size)',
};

function toSeries(series: SlideChartProps['series']): ChartSeries[] {
  return series.map((entry, index) => {
    const { key, label, color } =
      typeof entry === 'string' ? { key: entry } : entry;
    return {
      key,
      label: label ?? key,
      color: color ? slideColor(color) : chartPaletteColor(index),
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

function seriesElement(input: ChartInput, { key, label, color }: ChartSeries) {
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

// Room for an axis title beside the tick labels, in px.
const TITLE_ROOM = 32;
const AXIS_HEIGHT = 30;

function xAxisTitle(title: string | null) {
  if (!title) return {};
  return {
    height: AXIS_HEIGHT + TITLE_ROOM,
    label: { value: title, position: 'insideBottom' as const, style: TICK },
  };
}

function yAxisTitle(title: string | null) {
  if (!title) return {};
  return {
    label: {
      value: title,
      angle: -90,
      position: 'left' as const,
      style: { ...TICK, textAnchor: 'middle' as const },
    },
  };
}

function axisTitles(input: ChartInput): [string | null, string | null] {
  return input.type === 'bar'
    ? [input.valueTitle, input.categoryTitle]
    : [input.categoryTitle, input.valueTitle];
}

// Called as a function: the axes stay plain elements in the chart's children.
function cartesianAxes(input: ChartInput) {
  const [xTitle, yTitle] = axisTitles(input);
  return input.type === 'bar' ? (
    <>
      <XAxis type="number" tick={TICK} {...xAxisTitle(xTitle)} />
      <YAxis
        type="category"
        dataKey={input.category}
        tick={TICK}
        width={yAxisWidth(input, 'category')}
        {...yAxisTitle(yTitle)}
      />
    </>
  ) : (
    <>
      <XAxis dataKey={input.category} tick={TICK} {...xAxisTitle(xTitle)} />
      <YAxis
        tick={TICK}
        width={yAxisWidth(input, 'value')}
        {...yAxisTitle(yTitle)}
      />
    </>
  );
}

function CartesianSlideChart(input: ChartInput) {
  const { type, rows, series } = input;
  const horizontal = type === 'bar';
  const Chart = CARTESIAN_CHARTS[type as keyof typeof CARTESIAN_CHARTS];
  const [, yTitle] = axisTitles(input);
  return (
    <Chart
      data={[...rows]}
      layout={horizontal ? 'vertical' : 'horizontal'}
      responsive
      style={CHART_STYLE}
      margin={{
        top: 24,
        right: 32,
        bottom: 8,
        left: yTitle ? 8 + TITLE_ROOM : 8,
      }}
    >
      <CartesianGrid
        stroke="var(--slide-border)"
        vertical={horizontal}
        horizontal={!horizontal}
      />
      {cartesianAxes(input)}
      {series.map((entry) => seriesElement(input, entry))}
    </Chart>
  );
}

/** Each slice takes its colour from its row's `fill`. */
function PieSlideChart({ type, rows, category, series, labels }: ChartInput) {
  const [first] = series;
  const slices = rows.map((row, index) => ({
    ...row,
    fill: chartPaletteColor(index),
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
          // Clockwise from 12 o'clock, as PowerPoint draws the exported chart.
          startAngle={90}
          endAngle={-270}
          label={labels ? LABEL_STYLE : false}
          isAnimationActive={false}
        />
      )}
    </PieChart>
  );
}

function isDataResult(data: SlideChartProps['data']): data is DataResult {
  return !Array.isArray(data);
}

function chartInput(
  props: SlideChartProps,
  rows: readonly ChartRow[],
): ChartInput {
  const { type, category, series, stacked, legend, labels } = props;
  const pie = type === 'pie' || type === 'doughnut';
  return {
    type,
    rows,
    category,
    series: toSeries(series),
    // Slide code may pass "false" or 1; the chart draws whatever is truthy.
    stacked: Boolean(stacked),
    legend: legend == null ? pie || series.length > 1 : Boolean(legend),
    labels: Boolean(labels),
    categoryTitle: props.categoryTitle ?? null,
    valueTitle: props.valueTitle ?? null,
  };
}

/** A chart in the deck's design that the PowerPoint export can rebuild natively. */
export function SlideChart(props: SlideChartProps) {
  const { type, data, className, style, x, y, width, height } = props;
  const boxStyle = { ...placementStyle({ x, y, width, height }), ...style };
  if (isDataResult(data) && data.status !== 'ready') {
    return (
      <div className={className} style={boxStyle}>
        <DataPlaceholder status={data.status} className="h-full" />
      </div>
    );
  }
  const rows = isDataResult(data) ? data.rows : data;
  const input = chartInput(props, rows);
  const pie = type === 'pie' || type === 'doughnut';
  return (
    <div
      ref={registerChart(input)}
      data-slide-chart={type}
      className={cn('ayunis-slide-chart', className)}
      style={boxStyle}
    >
      <div className="ayunis-slide-chart-plot">
        {pie ? (
          <PieSlideChart {...input} />
        ) : (
          <CartesianSlideChart {...input} />
        )}
      </div>
      {input.legend && <ChartLegend input={input} />}
    </div>
  );
}
