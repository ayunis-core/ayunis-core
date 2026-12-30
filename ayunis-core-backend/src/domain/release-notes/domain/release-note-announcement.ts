import type { ReleaseNote } from './release-note.entity';

/**
 * Only announced notes can be unread. The notes of the first sync are old
 * news, and an edited note stays read for those who have read it.
 */
export function isAnnounced(
  existing: ReleaseNote | null,
  isFirstSync: boolean,
): boolean {
  return existing ? existing.announced : !isFirstSync;
}
