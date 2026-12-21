import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { registeredChart } from './chart-registry';
import { SlideChart, type SlideChartProps } from './slide-chart';

const rows = [
  { year: '2026', amount: 4.4 },
  { year: '2027', amount: 5.2 },
];

function recordedChart(props: Partial<SlideChartProps>) {
  const container = document.createElement('div');
  const root = createRoot(container);
  act(() =>
    root.render(
      <SlideChart
        type="column"
        data={rows}
        category="year"
        series={['amount']}
        {...props}
      />,
    ),
  );
  const element = container.querySelector('[data-slide-chart]');
  const chart = element ? registeredChart(element) : undefined;
  act(() => root.unmount());
  return chart;
}

describe('SlideChart', () => {
  it('records string and number flags as the booleans the slide draws, so the export accepts the chart', () => {
    const chart = recordedChart({
      // Slide code is plain JavaScript; models write these.
      stacked: 'false' as unknown as boolean,
      legend: 'true' as unknown as boolean,
      labels: 1 as unknown as boolean,
    });

    expect(chart).toMatchObject({ stacked: true, legend: true, labels: true });
  });
});
