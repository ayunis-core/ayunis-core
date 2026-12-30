import { expect, it } from 'vitest';
import type { HastElement, HastNode } from '#/shared/lib/markdown/hast.ts';
import { chartContent } from './chart-content';

const el = (
  tagName: string,
  children: HastNode[],
  properties = {},
): HastElement => ({ type: 'element', tagName, children, properties });
const text = (value: string): HastNode => ({ type: 'text', value });
const row = (name: string, value: number) =>
  el('tr', [el('td', [text(name)]), el('td', [], { 'data-value': value })]);

it('draws only its own table, not one in the text below it', () => {
  const header = el('tr', [
    el('th', [text('Jahr')]),
    el('th', [text('{{pii:PERSON_NAME_1}}')], { 'data-series': true }),
  ]);
  const chart = el('visual-chart', [
    el('visual-title', [text('Fälle')]),
    el('visual-chart-data', [el('table', [header, row('2024', 3)])]),
    el('visual-body', [
      el('visual-title', [text('Mehr')]),
      el('table', [row('2025', 9)]),
    ]),
  ]);

  expect(
    chartContent(
      chart,
      new Map([['{{pii:PERSON_NAME_1}}', { value: 'Elif Kaya' }]]),
    ),
  ).toEqual({
    title: 'Fälle',
    categories: ['2024'],
    series: [{ label: 'Elif Kaya', values: [3] }],
    sources: [],
  });
});
