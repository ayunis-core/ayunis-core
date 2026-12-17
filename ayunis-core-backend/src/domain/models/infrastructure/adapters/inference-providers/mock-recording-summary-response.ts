import type { ProviderRequest } from '@ayunis/inference';
import { BUILT_IN_RECORDING_TEMPLATE } from 'src/domain/recording-templates/domain/built-in-recording-template';

export const MOCK_RECORDING_TITLE = 'Sitzung des Gemeinderats';

// The first sentence of the recordings module's summary rules
// (RECORDING_SUMMARY_RULES).
const RECORDING_SUMMARY_INSTRUCTIONS =
  'You write the minutes of a meeting from its transcript.';

// The rules end with the template's instructions in these tags
// (recordingSummaryInstructions).
const TEMPLATE_INSTRUCTIONS = /<template>\n([\s\S]*)\n<\/template>$/;

/**
 * A recording summary starts with the title line its instructions ask for,
 * followed by the default reply, so E2E can prove that the title names the
 * recording and that the summary still names the model that wrote it.
 * Minutes from a template other than the built-in one end with the first
 * line of its instructions, so E2E can tell which instructions a set was
 * written from.
 */
export function mockRecordingSummaryText(
  request: ProviderRequest,
  defaultResponseText: string,
): string | null {
  if (!request.instructions.startsWith(RECORDING_SUMMARY_INSTRUCTIONS)) {
    return null;
  }
  const minutes = `# ${MOCK_RECORDING_TITLE}\n\n${defaultResponseText}`;
  const template = TEMPLATE_INSTRUCTIONS.exec(request.instructions)?.[1];
  if (!template || template === BUILT_IN_RECORDING_TEMPLATE.instructions) {
    return minutes;
  }
  const firstLine = template.split('\n').find((line) => line.trim() !== '');
  return firstLine ? `${minutes}\n\n${firstLine.trim()}` : minutes;
}
