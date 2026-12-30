import {
  isHtmlFile,
  isOfficeDocumentFile,
  type DetectedFileType,
} from 'src/common/util/file-type';

/**
 * Each extracted attachment can cost an OCR call (and a Gotenberg conversion),
 * so one uploaded email must not fan out into an unbounded number of them.
 */
export const MAX_EXTRACTED_EMAIL_ATTACHMENTS = 10;

const MAX_EMAIL_ATTACHMENT_DEPTH = 1;

/**
 * Attached emails are extracted, but their own attachments stay listed by
 * name. `emailDepth` is 0 for the uploaded email.
 */
export function extractsAttachmentsAtDepth(emailDepth: number): boolean {
  return emailDepth < MAX_EMAIL_ATTACHMENT_DEPTH;
}

/**
 * Audio is deliberately absent: transcribing attachments would incur
 * transcription costs the user never asked for.
 */
export function isExtractableAttachment(fileType: DetectedFileType): boolean {
  return (
    fileType === 'pdf' ||
    fileType === 'txt' ||
    isHtmlFile(fileType) ||
    fileType === 'eml' ||
    fileType === 'msg' ||
    isOfficeDocumentFile(fileType)
  );
}
