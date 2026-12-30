import type { ChartSeries, PieSlice } from '@ayunis/chat/charts';

/** A stored call of a chart tool; the model may have left anything out. */
interface ChartParams {
  chartTitle?: string;
  insight?: string;
  xAxis?: string[];
  yAxis?: Partial<ChartSeries>[];
  data?: Partial<PieSlice>[];
}

type ResolveText = (text: string) => string;

export function chartText(params: unknown, resolve: ResolveText) {
  const { chartTitle, insight } = params as ChartParams;
  return {
    title: chartTitle && resolve(chartTitle),
    insight: insight?.trim() ? resolve(insight) : undefined,
  };
}

export function seriesChartData(params: unknown, resolve: ResolveText) {
  const { xAxis, yAxis } = params as ChartParams;
  return {
    categories: (xAxis ?? []).map((name) =>
      typeof name === 'string' ? resolve(name) : name,
    ),
    series: (yAxis ?? []).flatMap(({ label, values }) =>
      Array.isArray(values)
        ? [{ label: resolve(String(label ?? '')), values }]
        : [],
    ),
  };
}

export function pieSlices(params: unknown, resolve: ResolveText): PieSlice[] {
  const { data } = params as ChartParams;
  return (data ?? []).flatMap(({ label, value }) =>
    value === undefined ? [] : [{ label: resolve(String(label ?? '')), value }],
  );
}
