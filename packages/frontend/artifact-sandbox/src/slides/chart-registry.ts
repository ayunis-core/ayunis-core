export type SlideChartType =
  'bar' | 'column' | 'line' | 'area' | 'pie' | 'doughnut';

export type ChartRow = Readonly<Record<string, unknown>>;

export interface ChartSeries {
  readonly key: string;
  readonly label: string;
  /** A CSS colour, `var(--slide-…)` for the design's. */
  readonly color: string;
}

/** What a `SlideChart` draws, as the PowerPoint export rebuilds it. */
export interface ChartInput {
  readonly type: SlideChartType;
  readonly rows: readonly ChartRow[];
  readonly category: string;
  readonly series: readonly ChartSeries[];
  readonly stacked: boolean;
  readonly legend: boolean;
  readonly labels: boolean;
  readonly categoryTitle: string | null;
  readonly valueTitle: string | null;
}

// The data lives in the chart's props, not in what recharts draws.
const charts = new WeakMap<Element, ChartInput>();

/** A ref that records what the chart's element shows. */
export function registerChart(chart: ChartInput) {
  return (element: Element | null) => {
    if (element) charts.set(element, chart);
  };
}

export function registeredChart(element: Element): ChartInput | undefined {
  return charts.get(element);
}
