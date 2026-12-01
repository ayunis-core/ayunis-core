import { officeReady, officeUi } from '@ayunis/office-addin/office';

const WORD_API_MIN_VERSION = '1.1';

export type WordHostSupport =
  | 'supported'
  | 'officeUnavailable'
  | 'wrongHost'
  | 'unsupportedApi'
  | 'unsupportedDialog';

export async function checkWordHostSupport(): Promise<WordHostSupport> {
  try {
    await officeReady();
    if (Office.context.host !== Office.HostType.Word) return 'wrongHost';
    if (
      !Office.context.requirements.isSetSupported(
        'WordApi',
        WORD_API_MIN_VERSION,
      )
    ) {
      return 'unsupportedApi';
    }
    if (typeof officeUi()?.displayDialogAsync !== 'function') {
      return 'unsupportedDialog';
    }
    return 'supported';
  } catch {
    return 'officeUnavailable';
  }
}
