import type { ProviderRequest } from '@ayunis/inference';
import { RECORDING_SUMMARY_INSTRUCTIONS } from 'src/domain/recordings/application/models/recording-summary-prompt';

export const MOCK_RECORDING_TITLE = 'Sitzung des Gemeinderats';

/**
 * A recording summary starts with the title line its instructions ask for,
 * followed by the default reply, so E2E can prove that the title names the
 * recording and that the summary still names the model that wrote it.
 */
export function mockRecordingSummaryText(
  request: ProviderRequest,
  defaultResponseText: string,
): string | null {
  if (request.instructions !== RECORDING_SUMMARY_INSTRUCTIONS) return null;
  return `# ${MOCK_RECORDING_TITLE}\n\n${defaultResponseText}`;
}
