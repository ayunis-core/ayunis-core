import {
  recordingUploadsControllerCompleteUpload,
  recordingUploadsControllerCreateUpload,
} from '@/shared/api/endpoints';
import type { RecordingResponseDto } from '@/shared/api/schemas';
import type { UploadTargetOperations } from '@/shared/api/source-upload';

/** The template the recording's first minutes come from travels with the upload. */
export function recordingAudioUploadTarget(
  recordingId: string,
  templateId: string,
): UploadTargetOperations<RecordingResponseDto> {
  return {
    createUploadSession: (file, signal) =>
      recordingUploadsControllerCreateUpload(
        recordingId,
        {
          fileName: file.name,
          mimeType: file.type,
          fileSize: file.size,
          templateId,
        },
        { signal },
      ),
    completeUpload: (uploadId, signal) =>
      recordingUploadsControllerCompleteUpload(
        recordingId,
        uploadId,
        { templateId },
        { signal },
      ),
  };
}
