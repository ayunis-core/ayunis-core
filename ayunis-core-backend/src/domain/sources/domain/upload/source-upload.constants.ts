import * as path from 'path';

/** A browser must finish transferring within this window after creation. */
export const SOURCE_UPLOAD_SESSION_TTL_MS = 2 * 60 * 60 * 1000;
/** Signed URLs are short-lived; the client re-signs on retry. */
export const SOURCE_UPLOAD_URL_TTL_SECONDS = 15 * 60;
/** Files above this size are transferred as S3 multipart uploads. */
export const SOURCE_UPLOAD_MULTIPART_THRESHOLD_BYTES = 8 * 1024 * 1024;
/** S3 requires every part except the last to be at least 5 MiB. */
export const SOURCE_UPLOAD_PART_SIZE_BYTES = 8 * 1024 * 1024;
/** Finished sessions are kept this long for idempotent completion replays. */
export const SOURCE_UPLOAD_SESSION_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
/** A chat file's original is kept this long to hand it to integrations. */
export const CHAT_ORIGINAL_RETENTION_MS = 24 * 60 * 60 * 1000;

/**
 * Key of a directly uploaded original. Lives under the org's top-level prefix
 * so the org purge and orphan sweep cover it (see org-storage-layout.ts).
 */
export function buildSourceUploadKey(
  orgId: string,
  sessionId: string,
  fileName: string,
): string {
  return `${orgId}/uploads/${sessionId}/${uploadObjectFileName(fileName)}`;
}

/**
 * Synced files' originals live beside the uploaded ones, not under
 * `uploads/`, whose sweep aborts every multipart upload no session claims.
 */
export const SYNCED_ORIGINALS_SEGMENT = 'synced';

export function buildSyncedOriginalKey(
  orgId: string,
  sourceId: string,
  fileName: string,
): string {
  return `${orgId}/${SYNCED_ORIGINALS_SEGMENT}/${sourceId}/${uploadObjectFileName(fileName)}`;
}

/**
 * MinIO stores every key segment as a directory entry and rejects a longer
 * one with `XMinioInvalidObjectName`.
 */
const MAX_OBJECT_FILE_NAME_LENGTH = 255;
const MAX_KEPT_EXTENSION_LENGTH = 16;

/** The last segment of the key a file with this name is uploaded under. */
export function uploadObjectFileName(fileName: string): string {
  const sanitizedFileName = path
    .basename(fileName)
    .replace(/[^a-zA-Z0-9._-]/g, '_');
  return ['', '.', '..'].includes(sanitizedFileName)
    ? 'upload'
    : shortenedToSegment(sanitizedFileName);
}

/** Sanitized names are ASCII, so their length is their size in bytes. */
function shortenedToSegment(fileName: string): string {
  if (fileName.length <= MAX_OBJECT_FILE_NAME_LENGTH) return fileName;
  const extension = path.extname(fileName);
  const kept = extension.length <= MAX_KEPT_EXTENSION_LENGTH ? extension : '';
  return fileName.slice(0, MAX_OBJECT_FILE_NAME_LENGTH - kept.length) + kept;
}
