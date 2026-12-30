import { describe, expect, it } from 'vitest';
import { readColumns } from './table-numbers.ts';

const readColumn = (cells: string[]) => readColumns([cells])[0];

describe('numbers of a table column', () => {
  it.each<[string, string[], (number | null)[]]>([
    ['German thousands', ['18.200', '18.450'], [18200, 18450]],
    ['English thousands', ['18,200', '18,450'], [18200, 18450]],
    ['thousands next to small numbers', ['1.200', '950'], [1200, 950]],
    ['millions', ['1.234.567', '12,000,000'], [1234567, 12000000]],
    ['German decimals', ['1.234,5', '18.200', '0,75'], [1234.5, 18200, 0.75]],
    ['English decimals', ['1,234.5', '18,200', '0.75'], [1234.5, 18200, 0.75]],
    ['three decimals after a zero', ['0.125', '1.250'], [0.125, 1.25]],
    ['three decimals next to fewer', ['12,5', '1,250'], [12.5, 1.25]],
    ['one decimal in each notation', ['1,5', '2.5'], [1.5, 2.5]],
    [
      'spaces and apostrophes',
      ['18 200', '18 450', "1'000"],
      [18200, 18450, 1000],
    ],
    [
      'units',
      ['42 %', '12 €', '€ 7', '3,5 Mio. €', '9 t CO2', '80m2'],
      [42, 12, 7, 3500000, 9, 80],
    ],
    ['notes', ['12*', '14 (Prognose)'], [12, 14]],
    ['one scale for all', ['1,2 Mio. €', '3 Mio. €'], [1.2, 3]],
    [
      'two scales',
      ['900 Tsd.', '4,35 Mio.', '3 Mrd.'],
      [900000, 4350000, 3000000000],
    ],
    ['signs', ['+3', '-4', '−5,5', '- 6 €'], [3, -4, -5.5, -6]],
    [
      'missing values',
      ['12', '–', '', 'k. A.', '-'],
      [12, null, null, null, null],
    ],
    [
      'markers beside the number',
      ['7 {{source:a|S. 3}}', '{{pii:X_1}} 8'],
      [7, 8],
    ],
  ])('reads %s', (_, cells, expected) => {
    expect(readColumn(cells)).toEqual(expected);
  });

  it.each([
    [['5–10', '12']],
    [['< 5', '12']],
    [['3. Mai', '12']],
    [['10:30 Uhr', '12']],
    [['12.03.2024', '12']],
    [['1.23.456', '12']],
    [['5 bis 10', '12']],
    [['Q1', '12']],
    [['1e3', '12']],
    [['10h30', '12']],
    [['1,23.456', '12']],
  ])('leaves a gap rather than guess in %j', ([unclear, clear]) => {
    expect(readColumn([unclear, clear, clear])).toEqual([null, 12, 12]);
  });

  it('lets an unclear cell decide nothing about the others', () => {
    expect(readColumn(['1,23.456', '18.200'])).toBeUndefined();
    expect(readColumn(['1,23.456', '18.200', '18.450'])).toEqual([
      null,
      18200,
      18450,
    ]);
    expect(readColumn(['1.2.3 Tsd.', '3 Mio.', '4 Mio.'])).toEqual([
      null,
      3,
      4,
    ]);
  });

  it('reads short and English scales, but not units that start alike', () => {
    expect(readColumn(['900k', '1.2M', '2 billion', '3 T€'])).toEqual([
      900000, 1200000, 2000000000, 3000,
    ]);
    expect(readColumn(['5 km', '7 m', '3 kWh'])).toEqual([5, 7, 3]);
  });

  it('puts all columns on one scale, since they share an axis', () => {
    expect(
      readColumns([
        ['900 Tsd.', '950 Tsd.'],
        ['3 Mio.', '4,5 Mio.'],
        ['Text', 'Mrd.'],
      ]),
    ).toEqual([[900000, 950000], [3000000, 4500000], undefined]);
  });

  it('leaves a gap where a column writes decimals in both notations', () => {
    expect(readColumn(['1,5', '2.5', '18.200'])).toEqual([1.5, 2.5, null]);
  });

  it('finds no numbers in a column of mostly text', () => {
    expect(readColumn(['Antrag', 'Prüfung', '2'])).toBeUndefined();
    expect(readColumn(['–', ''])).toBeUndefined();
  });
});
