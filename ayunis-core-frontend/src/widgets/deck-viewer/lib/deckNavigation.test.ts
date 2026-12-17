import { describe, expect, it } from 'vitest';
import { currentSlideIndex, navigationTarget } from './deckNavigation';

const deck = (...ids: string[]) => ids.map((id) => ({ id, code: '' }));

describe('currentSlideIndex', () => {
  it('keeps the chosen slide when another version moved it', () => {
    expect(
      currentSlideIndex(deck('a', 'x', 'b', 'c'), { id: 'b', position: 1 }),
    ).toBe(2);
  });

  it('shows the slide at the chosen position when the version doesn’t have the chosen slide', () => {
    expect(
      currentSlideIndex(deck('a', 'c', 'd'), { id: 'b', position: 1 }),
    ).toBe(1);
  });

  it('shows the last slide when the version is shorter than the chosen position', () => {
    expect(currentSlideIndex(deck('a', 'b'), { id: 'e', position: 4 })).toBe(1);
  });
});

describe('navigationTarget', () => {
  const slides = deck('a', 'b', 'c');

  it('stays on the first and last slide instead of wrapping around', () => {
    expect(navigationTarget(slides, 0, { step: 'previous' })).toBe(0);
    expect(navigationTarget(slides, 2, { step: 'next' })).toBe(2);
  });

  it('ignores a slide the deck doesn’t have', () => {
    expect(navigationTarget(slides, 1, { slideId: 'gone' })).toBeNull();
  });
});
