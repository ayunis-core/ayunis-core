import { describe, expect, it } from 'vitest';
import { getPaginationItems } from './get-pagination-items';

describe('getPaginationItems', () => {
  it.each([0, -1, 4.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'does not generate targets for an invalid page or count of %s',
    (invalid) => {
      expect(getPaginationItems(invalid, 10)).toEqual([]);
      expect(getPaginationItems(4, invalid)).toEqual([]);
    },
  );

  it('keeps all seven pages visible even at the start', () => {
    expect(getPaginationItems(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it.each([
    { current: 1, expected: [1, 2, 'trailing-ellipsis', 8] },
    { current: 3, expected: [1, 2, 3, 4, 'trailing-ellipsis', 8] },
    {
      current: 4,
      expected: [1, 'leading-ellipsis', 3, 4, 5, 'trailing-ellipsis', 8],
    },
    {
      current: 5,
      expected: [1, 'leading-ellipsis', 4, 5, 6, 'trailing-ellipsis', 8],
    },
    { current: 6, expected: [1, 'leading-ellipsis', 5, 6, 7, 8] },
    { current: 8, expected: [1, 'leading-ellipsis', 7, 8] },
  ])(
    'marks only omitted pages on page $current of 8',
    ({ current, expected }) => {
      expect(getPaginationItems(current, 8)).toEqual(expected);
    },
  );
});
