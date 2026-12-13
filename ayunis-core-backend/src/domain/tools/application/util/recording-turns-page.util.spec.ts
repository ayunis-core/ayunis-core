import { pageOfTurns } from './recording-turns-page.util';

interface Turn {
  start: number;
  text: string;
}

const size = (turn: Turn) => turn.text.length;

function readAll(turns: Turn[], budget: number): Turn[][] {
  const pages: Turn[][] = [];
  let fromSeconds: number | null = 0;
  while (fromSeconds !== null) {
    const from: number = fromSeconds;
    const page = pageOfTurns(
      turns.filter((turn) => turn.start >= from),
      size,
      budget,
    );
    pages.push(page.turns);
    fromSeconds = page.fromSeconds;
  }
  return pages;
}

describe('pageOfTurns', () => {
  it('returns a long transcript completely across fromSeconds pages, without gaps or duplicates', () => {
    const turns = Array.from({ length: 300 }, (_, index) => ({
      // Overlapping speech: some turns start at the same time.
      start: Math.floor(index / 3) * 7.25,
      text: `Beitrag ${index} ${'x'.repeat(index % 40)}`,
    }));

    const pages = readAll(turns, 600);

    expect(pages.length).toBeGreaterThan(10);
    expect(pages.flat()).toEqual(turns);
    for (const page of pages) {
      expect(
        page.map(size).reduce((sum, length) => sum + length, 0),
      ).toBeLessThanOrEqual(600);
    }
  });

  it('ends a page before turns that start at the same time as the next, so continuing from that time repeats none', () => {
    const turns = [
      { start: 0, text: 'a'.repeat(40) },
      { start: 5, text: 'b'.repeat(40) },
      { start: 5, text: 'c'.repeat(40) },
      { start: 9, text: 'd'.repeat(40) },
    ];

    const page = pageOfTurns(turns, size, 100);

    expect(page).toEqual({ turns: [turns[0]], fromSeconds: 5 });
  });

  it('returns turns that start at the same time together even beyond the budget, so the cursor always moves on', () => {
    const turns = [
      { start: 5, text: 'a'.repeat(80) },
      { start: 5, text: 'b'.repeat(80) },
      { start: 9, text: 'c'.repeat(10) },
    ];

    expect(pageOfTurns(turns, size, 100)).toEqual({
      turns: turns.slice(0, 2),
      fromSeconds: 9,
    });
  });

  it('returns every turn without a cursor when they fit', () => {
    const turns = [
      { start: 0, text: 'a' },
      { start: 1, text: 'b' },
    ];

    expect(pageOfTurns(turns, size, 100)).toEqual({
      turns,
      fromSeconds: null,
    });
    expect(pageOfTurns([], size, 100)).toEqual({
      turns: [],
      fromSeconds: null,
    });
  });
});
