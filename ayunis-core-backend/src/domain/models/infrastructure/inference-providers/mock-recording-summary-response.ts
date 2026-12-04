import type { ProviderRequest } from '@ayunis/inference';

export const MOCK_RECORDING_TITLE = 'Sitzung des Gemeinderats';

// The first sentence of the recordings module's summary instructions
// (RECORDING_SUMMARY_INSTRUCTIONS).
const RECORDING_SUMMARY_INSTRUCTIONS =
  'You write the minutes of a meeting from its transcript.';

/**
 * A recording summary starts with the title line its instructions ask for,
 * followed by the default reply, so E2E can prove that the title names the
 * recording and that the summary still names the model that wrote it.
 */
export function mockRecordingSummaryText(
  request: ProviderRequest,
  defaultResponseText: string,
): string | null {
  if (!request.instructions.startsWith(RECORDING_SUMMARY_INSTRUCTIONS)) {
    return null;
  }
  return `# ${MOCK_RECORDING_TITLE}\n\n${defaultResponseText}`;
}
