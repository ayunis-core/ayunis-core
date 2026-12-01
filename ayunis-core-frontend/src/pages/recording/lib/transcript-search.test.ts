import { describe, expect, it } from 'vitest';
import { searchTranscript } from './transcript-search';

describe('searchTranscript', () => {
  it('numbers the hits across turns in reading order, ignoring case', () => {
    const { parts, total } = searchTranscript(
      ['Der Haushalt und der Haushaltsplan.', 'Kein Treffer.', 'HAUSHALT'],
      'haushalt',
    );

    expect(total).toBe(3);
    expect(parts).toEqual([
      [
        { text: 'Der ' },
        { text: 'Haushalt', match: 0 },
        { text: ' und der ' },
        { text: 'Haushalt', match: 1 },
        { text: 'splan.' },
      ],
      [{ text: 'Kein Treffer.' }],
      [{ text: 'HAUSHALT', match: 2 }],
    ]);
  });

  it('matches a term with regular-expression characters literally', () => {
    const { parts, total } = searchTranscript(
      ['Kosten (netto): 3.000 €', 'Kosten netto 3000 €'],
      '(netto): 3.0',
    );

    expect(total).toBe(1);
    expect(parts[0]).toContainEqual({ text: '(netto): 3.0', match: 0 });
  });

  it('finds nothing for an empty or blank term and keeps the text whole', () => {
    expect(searchTranscript(['Guten Morgen'], '  ')).toEqual({
      parts: [[{ text: 'Guten Morgen' }]],
      total: 0,
    });
  });
});
