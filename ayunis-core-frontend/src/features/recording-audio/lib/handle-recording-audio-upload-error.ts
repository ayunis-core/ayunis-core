import type { i18n as I18n, TFunction } from 'i18next';
import extractErrorData from '@/shared/api/extract-error-data';
import handleSourceUploadError from '@/shared/lib/handle-source-upload-error';
import { showError } from '@/shared/lib/toast';

const ERROR_KEYS: Record<string, string> = {
  RECORDING_AUDIO_ALREADY_UPLOADED: 'audio.alreadyUploaded',
  RECORDING_TEMPLATE_NOT_FOUND: 'audio.templateNotFound',
  RECORDING_TEMPLATE_NOT_USABLE: 'audio.templateNotUsable',
};

/**
 * `tRecordings` reads the `recordings` namespace, `tCommon` the `common` one
 * with the shared upload messages (type, size, interrupted upload, fair use, …).
 */
export function handleRecordingAudioUploadError(
  error: unknown,
  tRecordings: TFunction,
  tCommon: TFunction,
  i18n: I18n,
): void {
  try {
    const { code } = extractErrorData(error);
    const key = ERROR_KEYS[code];
    if (key) {
      showError(tRecordings(key));
      return;
    }
  } catch {
    // Not an API error; the shared handler reports it generically.
  }
  handleSourceUploadError(error, tCommon, i18n);
}
