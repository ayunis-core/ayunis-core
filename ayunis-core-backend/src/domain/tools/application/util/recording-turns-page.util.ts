export interface TurnsPage<T> {
  turns: T[];
  /** Where the next page starts, or null when every turn is on this one. */
  fromSeconds: number | null;
}

/**
 * The first turns, in time order, whose sizes fit the budget. A page never
 * ends between turns that start at the same time, so continuing with the
 * turns starting at `fromSeconds` repeats and skips none; when the first
 * such turns alone exceed the budget, they make up the page.
 */
export function pageOfTurns<T extends { start: number }>(
  turns: T[],
  size: (turn: T) => number,
  budget: number,
): TurnsPage<T> {
  const fitting = countFitting(turns, size, budget);
  if (fitting === turns.length) return { turns, fromSeconds: null };
  let end = fitting;
  while (end > 0 && turns[end - 1].start === turns[end].start) end--;
  if (end === 0) {
    end = 1;
    while (end < turns.length && turns[end].start === turns[0].start) end++;
  }
  return {
    turns: turns.slice(0, end),
    fromSeconds: end < turns.length ? turns[end].start : null,
  };
}

function countFitting<T>(
  turns: T[],
  size: (turn: T) => number,
  budget: number,
): number {
  let used = 0;
  for (const [index, turn] of turns.entries()) {
    used += size(turn);
    if (used > budget) return index;
  }
  return turns.length;
}
