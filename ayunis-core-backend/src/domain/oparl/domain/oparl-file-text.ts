import type { DetectedFileType } from 'src/common/util/file-type';

/** Where the text of a mirrored file stands; a file without a row is still to be read. */
export enum OparlFileTextStatus {
  EXTRACTED = 'extracted',
  /** Kept as metadata only, for `skipReason`, until the file changes. */
  SKIPPED = 'skipped',
  /** Could not be read for now (unreachable, OCR unavailable); tried again on later runs. */
  FAILED = 'failed',
}

export enum OparlFileSkipReason {
  TOO_LARGE = 'too_large',
  TOO_MANY_PAGES = 'too_many_pages',
  UNSUPPORTED_TYPE = 'unsupported_type',
  /** Damaged, password-protected or without any text, even after OCR. */
  UNREADABLE = 'unreadable',
}

/** A failed file is tried on this many document runs before it waits for a change. */
export const OPARL_FILE_MAX_ATTEMPTS = 3;

/**
 * Audio, spreadsheets and emails are left out: transcription costs, and
 * they are rarely what a council publishes.
 */
const READABLE_FILE_TYPES = [
  'pdf',
  'txt',
  'html',
  'docx',
  'pptx',
  'odt',
  'odp',
] as const satisfies readonly DetectedFileType[];

export type OparlReadableFileType = (typeof READABLE_FILE_TYPES)[number];

export function isReadableFileType(
  type: DetectedFileType,
): type is OparlReadableFileType {
  return (READABLE_FILE_TYPES as readonly DetectedFileType[]).includes(type);
}

/**
 * Why a file is not even downloaded, by its metadata alone. An `unknown`
 * type is no reason: the download may tell it.
 */
export function fileSkipReason(
  file: { size: number | null; type: DetectedFileType },
  maxBytes: number,
): OparlFileSkipReason | null {
  if (file.size !== null && file.size > maxBytes)
    return OparlFileSkipReason.TOO_LARGE;
  if (file.type !== 'unknown' && !isReadableFileType(file.type))
    return OparlFileSkipReason.UNSUPPORTED_TYPE;
  return null;
}
