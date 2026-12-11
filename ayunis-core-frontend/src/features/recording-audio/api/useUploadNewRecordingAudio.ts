import { useTranslation } from 'react-i18next';
import { uploadSourceFile } from '@ayunis/api-client/source-upload';
import { recordingAudioUploadTarget } from './recording-audio-upload-target';
import { handleRecordingAudioUploadError } from '@/features/recording-audio/lib/handle-recording-audio-upload-error';

/**
 * Uploads the audio picked in a create dialog once its recording exists.
 * A failed upload is reported and the recording kept: its page offers the
 * upload again. Resolves whether the audio arrived.
 */
export function useUploadNewRecordingAudio() {
  const { t } = useTranslation('recordings');
  const { t: tCommon } = useTranslation('common');

  return async (recordingId: string, file: File): Promise<boolean> => {
    try {
      await uploadSourceFile(
        file,
        recordingAudioUploadTarget(recordingId),
        new AbortController().signal,
      );
      return true;
    } catch (error) {
      handleRecordingAudioUploadError(error, t, tCommon);
      return false;
    }
  };
}
