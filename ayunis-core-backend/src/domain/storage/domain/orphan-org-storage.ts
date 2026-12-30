import type { StorageObject } from './storage-object.entity';
import { extractOrgIdFromKey } from './org-storage-layout';

/**
 * How old the newest blob under an org's prefixes must be before they may be
 * purged. Guards against a race with org creation: a brand-new org may write
 * blobs before (or concurrently with) the org-id snapshot the sweep took, so
 * anything recently touched is left for the next run rather than purged.
 */
export const ORPHAN_STORAGE_SAFETY_WINDOW_MS = 24 * 60 * 60 * 1000;

type StoredObjectAge = Pick<StorageObject, 'objectName' | 'lastModified'>;

export interface PurgeableOrgs {
  /** Every org with objects in storage, existing or not. */
  storageOrgIds: string[];
  /** Those that no longer exist. */
  orphanOrgIds: string[];
  /** The orphans whose newest object is outside the safety window. */
  purgeableOrgIds: string[];
}

export function selectPurgeableOrgs(
  objects: StoredObjectAge[],
  existingOrgIds: ReadonlySet<string>,
  now: Date,
): PurgeableOrgs {
  const newestByOrg = newestObjectByOrg(objects, now);
  const cutoff = now.getTime() - ORPHAN_STORAGE_SAFETY_WINDOW_MS;

  const orphanOrgIds: string[] = [];
  const purgeableOrgIds: string[] = [];
  for (const [orgId, newest] of newestByOrg) {
    if (existingOrgIds.has(orgId)) continue;
    orphanOrgIds.push(orgId);
    if (newest > cutoff) continue;
    purgeableOrgIds.push(orgId);
  }
  return {
    storageOrgIds: [...newestByOrg.keys()],
    orphanOrgIds,
    purgeableOrgIds,
  };
}

/**
 * Maps each org id present in storage to the epoch-ms of its newest object.
 * An unknown last-modified time counts as now, so an org is never purged on
 * the strength of a missing timestamp.
 */
function newestObjectByOrg(
  objects: StoredObjectAge[],
  now: Date,
): Map<string, number> {
  const newestByOrg = new Map<string, number>();
  for (const { objectName, lastModified } of objects) {
    const orgId = extractOrgIdFromKey(objectName);
    if (!orgId) continue;
    const modified = lastModified?.getTime() ?? now.getTime();
    const newest = newestByOrg.get(orgId);
    if (newest === undefined || modified > newest) {
      newestByOrg.set(orgId, modified);
    }
  }
  return newestByOrg;
}
