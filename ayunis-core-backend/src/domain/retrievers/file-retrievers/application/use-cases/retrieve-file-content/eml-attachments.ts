import {
  isHtmlFile,
  isOfficeDocumentFile,
  type DetectedFileType,
} from 'src/common/util/file-type';

// Each extracted attachment can cost an OCR call (and a Gotenberg conversion),
// so one uploaded email must not fan out into an unbounded number of them.
const MAX_EXTRACTED_EML_ATTACHMENTS = 10;

// Bound additional work; an in-flight conversion or OCR request can outlast
// this budget. The document consumer heartbeats during extraction.
const EML_ATTACHMENT_TIME_BUDGET_MS = 5 * 60 * 1000;

export function attachmentSkipNote(
  sectionCount: number,
  startedAt: number,
): string | undefined {
  if (sectionCount >= MAX_EXTRACTED_EML_ATTACHMENTS) {
    return `[Content not extracted: only the first ${MAX_EXTRACTED_EML_ATTACHMENTS} attachments of an email are extracted.]`;
  }
  if (Date.now() - startedAt >= EML_ATTACHMENT_TIME_BUDGET_MS) {
    return "[Content not extracted: the time available for extracting this email's attachments ran out.]";
  }
  return undefined;
}

export function attachmentSection(filename: string, content: string): string {
  return `--- Attachment: ${filename} ---\n${content}`;
}

// Audio is deliberately absent: transcribing attachments would incur
// transcription costs the user never asked for.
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
