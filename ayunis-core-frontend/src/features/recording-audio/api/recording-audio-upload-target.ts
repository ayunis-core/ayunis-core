import {
  recordingUploadsControllerCompleteUpload,
  recordingUploadsControllerCreateUpload,
} from '@ayunis/api-client/endpoints';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import type { DirectSourceUploadTarget } from '@ayunis/api-client/source-upload';

/** The template the recording's first minutes come from travels with the upload. */
export function recordingAudioUploadTarget(
  recordingId: string,
  templateId: string,
): DirectSourceUploadTarget<RecordingResponseDto> {
  return {
    createSession: (file, signal) =>
      recordingUploadsControllerCreateUpload(
        recordingId,
        {
          fileName: file.name,
          mimeType: file.type,
          fileSize: file.size,
          templateId,
        },
        signal,
      ),
    complete: (uploadId, signal) =>
      recordingUploadsControllerCompleteUpload(
        recordingId,
        uploadId,
        { templateId },
        signal,
      ),
  };
}
