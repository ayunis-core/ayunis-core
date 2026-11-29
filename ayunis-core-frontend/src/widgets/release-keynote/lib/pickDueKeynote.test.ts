import { describe, expect, it } from 'vitest';
import type { ReleaseKeynote } from '@/widgets/release-keynote/model/release-keynote';
import { pickDueKeynote } from './pickDueKeynote';

const keynote = (key: string, publishedAt: string): ReleaseKeynote => ({
  key,
  publishedAt,
  scenes: [{ id: 'hero', type: 'hero' }],
});

const october = keynote('2026-10-memory', '2026-10-01');
const december = keynote('2026-12-routines', '2026-12-01');

describe('pickDueKeynote', () => {
  it('plays the newest keynote to a user who joined before it', () => {
    expect(
      pickDueKeynote([december, october], {
        joinedAt: '2026-09-15T08:00:00.000Z',
        seenKeys: [],
      }),
    ).toBe(december);
  });

  it('plays nothing to a user who joined after the release', () => {
    expect(
      pickDueKeynote([december], {
        joinedAt: '2026-12-02T08:00:00.000Z',
        seenKeys: [],
      }),
    ).toBeNull();
  });

  it('never falls back to an older keynote once the newest is seen', () => {
    expect(
      pickDueKeynote([october, december], {
        joinedAt: '2026-09-15T08:00:00.000Z',
        seenKeys: ['2026-12-routines'],
      }),
    ).toBeNull();
  });
});
