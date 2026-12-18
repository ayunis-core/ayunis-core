import type { ChartInput } from './chart-registry';
import { chartPaletteColor } from './design';

interface LegendEntry {
  readonly label: string;
  readonly color: string;
}

function legendEntries(input: ChartInput): LegendEntry[] {
  if (input.type !== 'pie' && input.type !== 'doughnut') {
    return input.series.map(({ label, color }) => ({ label, color }));
  }
  return input.rows.map((row, index) => {
    const name = row[input.category];
    return {
      label:
        typeof name === 'string' || typeof name === 'number'
          ? String(name)
          : '',
      color: chartPaletteColor(index),
    };
  });
}

/**
 * The legend under a chart, in HTML rather than recharts' Legend: recharts
 * measures its legend with getBoundingClientRect, which on a stage scaled
 * down to fit its frame returns scaled-down sizes, so the chart kept too
 * little room for it and the legend covered the axis labels.
 */
export function ChartLegend({ input }: { readonly input: ChartInput }) {
  return (
    <ul className="ayunis-slide-chart-legend">
      {legendEntries(input).map(({ label, color }, index) => (
        <li key={index}>
          <span
            className="ayunis-slide-chart-swatch"
            style={{ background: color }}
          />
          {label}
        </li>
      ))}
    </ul>
  );
}
