import {
  ORPHAN_STORAGE_SAFETY_WINDOW_MS,
  selectPurgeableOrgs,
} from './orphan-org-storage';

const ORG = '22222222-2222-4222-8222-222222222222';
const now = new Date('2026-06-15T02:00:00.000Z');
const aged = (ms: number) => new Date(now.getTime() - ms);

function purgeable(...ages: Array<Date | undefined>): string[] {
  const objects = ages.map((lastModified, index) => ({
    objectName: `${ORG}/${index}.png`,
    lastModified,
  }));
  return selectPurgeableOrgs(objects, new Set(), now).purgeableOrgIds;
}

describe('selectPurgeableOrgs', () => {
  it('purges once the newest object is exactly 24 hours old, not a millisecond earlier', () => {
    expect(purgeable(aged(ORPHAN_STORAGE_SAFETY_WINDOW_MS))).toEqual([ORG]);
    expect(purgeable(aged(ORPHAN_STORAGE_SAFETY_WINDOW_MS - 1))).toEqual([]);
  });

  it('keeps an org when a single object among old ones is recent or has no date', () => {
    const old = aged(10 * ORPHAN_STORAGE_SAFETY_WINDOW_MS);

    expect(purgeable(old, aged(0), old)).toEqual([]);
    expect(purgeable(old, undefined, old)).toEqual([]);
  });
});
