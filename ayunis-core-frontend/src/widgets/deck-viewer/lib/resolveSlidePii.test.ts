import type { ChartObject } from '@ayunis/artifact-sandbox/srcdoc';
import { describe, expect, it } from 'vitest';
import type { PiiMaskEntry } from '@/widgets/markdown';
import { resolveSlidePii } from './resolveSlidePii';

const mask: PiiMaskEntry = {
  id: '0d4f9c5e-7a36-4b34-9c1b-2f8d6a1e5b3c',
  token: '{{pii:PERSON_NAME_1}}',
  value: 'Erika Mustermann',
  category: 'person_name',
  unmasked: false,
};

const chart: ChartObject = {
  kind: 'chart',
  box: { x: 64, y: 160, width: 760, height: 420 },
  type: 'bar',
  categories: ['{{pii:PERSON_NAME_1}}', 'Team Nord'],
  series: [
    { name: 'Fälle {{pii:PERSON_NAME_1}}', color: '5F55A6', values: [4, 7] },
  ],
  sliceColors: [],
  stacked: false,
  legend: true,
  labels: false,
  categoryTitle: 'Bearbeitet von {{pii:PERSON_NAME_1}}',
  valueTitle: null,
  text: { fontFace: 'Segoe UI', fontSize: 18, color: '6E6E73' },
  labelColor: '1D1D1F',
  gridColor: 'D9D9DE',
};

describe('resolveSlidePii', () => {
  it("writes an anonymous chat's real values into a chart's categories, series names and titles", () => {
    const [slide] = resolveSlidePii(
      [{ slideId: 'a1', background: null, objects: [chart] }],
      new Map([[mask.token, mask]]),
    );

    expect(slide.objects[0]).toMatchObject({
      categories: ['Erika Mustermann', 'Team Nord'],
      series: [{ name: 'Fälle Erika Mustermann' }],
      categoryTitle: 'Bearbeitet von Erika Mustermann',
      valueTitle: null,
    });
  });
});
