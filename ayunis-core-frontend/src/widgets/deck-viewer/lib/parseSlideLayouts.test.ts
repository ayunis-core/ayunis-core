import { describe, expect, it } from 'vitest';
import { parseSlideLayouts } from './parseSlideLayouts';

describe('parseSlideLayouts', () => {
  it("keeps what a slide's code posts as its layout small and limited to the checked slides", () => {
    const layouts = parseSlideLayouts(
      [
        {
          slideId: 'budget',
          outside: {
            texts: ['x'.repeat(5_000), 'b', 'c', 'd', 42],
            graphics: 2,
            beyond: { bottom: 96.4, top: 'far' },
          },
          overflowing: Array.from({ length: 20 }, (_, index) => ({
            text: `Kosten ${index}`,
            box: { width: 400, height: 120 },
            beyond: { bottom: 30 },
            clipped: 'yes',
          })),
          drawn: [
            { kind: 'icon', text: null },
            { kind: 'script', text: 'not a part' },
            ...Array.from({ length: 20 }, () => ({
              kind: 'gradient',
              text: 'y'.repeat(5_000),
            })),
          ],
        },
        { slideId: 'not-checked', outside: null, overflowing: [] },
      ],
      new Set(['budget']),
    );

    expect([...layouts.keys()]).toEqual(['budget']);
    const budget = layouts.get('budget');
    expect(budget?.outside?.texts).toHaveLength(3);
    expect(budget?.outside?.texts[0].length).toBeLessThanOrEqual(121);
    expect(budget?.outside?.beyond).toEqual({
      top: 0,
      right: 0,
      bottom: 96,
      left: 0,
    });
    expect(budget?.overflowing).toHaveLength(5);
    expect(budget?.overflowing[0].clipped).toBe(false);
    expect(budget?.drawn).toHaveLength(12);
    expect(budget?.drawn[0]).toEqual({ kind: 'icon', text: null });
    expect(budget?.drawn.map(({ kind }) => kind)).not.toContain('script');
    expect(budget?.drawn[1].text?.length).toBeLessThanOrEqual(121);
  });
});
