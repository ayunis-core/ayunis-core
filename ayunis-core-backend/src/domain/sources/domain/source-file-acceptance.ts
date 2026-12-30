import {
  isAudioFile,
  isCSVFile,
  isDocumentSourceFile,
  isSpreadsheetFile,
  type DetectedFileType,
} from 'src/common/util/file-type';
import { SourceFileRejection } from './source-file-rejection.enum';
import { SourceUploadTargetType } from './upload/source-upload-target-type.enum';

export interface SourceFileLimits {
  /** What the target allows for documents of any other type. */
  documentMaxBytes: number;
  pdfMaxBytes: number;
  audioMaxBytes: number;
}

/** Whether the document pipeline reads the type: documents and tables. */
function isDocumentPipelineFile(detected: DetectedFileType): boolean {
  return (
    isDocumentSourceFile(detected) ||
    isCSVFile(detected) ||
    isSpreadsheetFile(detected)
  );
}

// Two types do not follow the document limit the target passes in.
// Recordings (AUDIO_MAX_UPLOAD_BYTES) are sent to the transcription provider
// whole, so their cap follows what one request may carry. PDFs
// (PDF_MAX_UPLOAD_BYTES) are processed from disk, so their size no longer
// drives memory use (AYC-1729).
export function maxSourceFileBytes(
  detected: DetectedFileType,
  limits: SourceFileLimits,
): number {
  if (isAudioFile(detected)) return limits.audioMaxBytes;
  if (detected === 'pdf') return limits.pdfMaxBytes;
  return limits.documentMaxBytes;
}

/** Recordings take audio only, every other target what the pipeline reads. */
function acceptsFileType(
  targetType: SourceUploadTargetType,
  detected: DetectedFileType,
): boolean {
  return targetType === SourceUploadTargetType.RECORDING
    ? isAudioFile(detected)
    : isDocumentPipelineFile(detected);
}

/** Why the target would not take the file, or null when it would. */
export function sourceFileRejection(
  file: { type: DetectedFileType; size: number },
  targetType: SourceUploadTargetType,
  limits: SourceFileLimits,
): SourceFileRejection | null {
  if (!acceptsFileType(targetType, file.type))
    return SourceFileRejection.UNSUPPORTED_TYPE;
  return file.size > maxSourceFileBytes(file.type, limits)
    ? SourceFileRejection.TOO_LARGE
    : null;
}
