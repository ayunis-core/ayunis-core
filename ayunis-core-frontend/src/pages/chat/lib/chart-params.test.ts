import { describe, expect, it } from 'vitest';
import { pieSlices, seriesChartData } from './chart-params';

const resolve = (text: string) => text;

describe('stored calls of the chart tools', () => {
  it('leave out what the model did not fill in instead of failing the whole chat', () => {
    expect(
      seriesChartData(
        { xAxis: ['Q1'], yAxis: [{ label: 'A' }, { values: [3] }] },
        resolve,
      ),
    ).toEqual({ categories: ['Q1'], series: [{ label: '', values: [3] }] });
    expect(
      pieSlices({ data: [{ label: 'A' }, { value: 3 }] }, resolve),
    ).toEqual([{ label: '', value: 3 }]);
    expect(seriesChartData({}, resolve)).toEqual({
      categories: [],
      series: [],
    });
    expect(pieSlices({}, resolve)).toEqual([]);
  });
});
