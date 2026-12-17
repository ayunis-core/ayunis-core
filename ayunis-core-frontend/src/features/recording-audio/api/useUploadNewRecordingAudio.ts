import { useTranslation } from 'react-i18next';
import { createSourceUpload } from '@/shared/api/source-upload';
import { recordingAudioUploadTarget } from './recording-audio-upload-target';
import { handleRecordingAudioUploadError } from '@/features/recording-audio/lib/handle-recording-audio-upload-error';

/**
 * Uploads the audio picked in a create dialog once its recording exists.
 * A failed upload is reported and the recording kept: its page offers the
 * upload again.
 */
export function useUploadNewRecordingAudio() {
  const { t } = useTranslation('recordings');
  const { t: tCommon } = useTranslation('common');

  return async (
    recordingId: string,
    file: File,
    templateId: string,
  ): Promise<void> => {
    try {
      const upload = createSourceUpload(
        file,
        recordingAudioUploadTarget(recordingId, templateId),
      );
      await upload.start();
    } catch (error) {
      handleRecordingAudioUploadError(error, t, tCommon);
    }
  };
}
