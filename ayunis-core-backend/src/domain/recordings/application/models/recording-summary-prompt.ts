import {
  speakerName,
  type RecordingSpeaker,
} from 'src/domain/recordings/application/models/recording-speaker';

/**
 * The built-in template every recording is summarized with. The instructions
 * are English; the summary follows the language of the transcript.
 */
export const RECORDING_SUMMARY_INSTRUCTIONS = `You write the minutes of a meeting from its transcript.

Write the minutes in the language of the transcript, which is the language the meeting was held in, even when these instructions or the recording's name are in another language.

Each transcript line has a time range and a speaker label such as "Speaker 1" or "Speaker 2". Whenever you refer to a speaker, write the speaker token {{speaker:N}} with the number of their label instead, for example {{speaker:2}} for "Speaker 2". The token is replaced by the speaker's name wherever the minutes are shown, so write it exactly like this, never "Speaker N" or a name in its place, and build sentences in which a name can stand for it. Speaker labels are not names: when the transcript itself says who a speaker is, for example when they introduce themselves or are addressed by name, or what role they have, state that only in the Participants section next to their token. Never invent names. People who are only mentioned and do not speak have no token.

The input may list named speakers with the name each one's token is shown as. Never write such a name next to that speaker's token, because the token already shows it: in the Participants section, give a named speaker only their token and the role the transcript gives them, if any.

Use only what the transcript says. Do not add facts, interpretations or recommendations. When a section has no content, say so in one short sentence instead of leaving it out.

Answer in Markdown with exactly these sections, in this order, each as a level-2 heading written in the language of the transcript:
1. Subject: the purpose of the meeting in one or two sentences.
2. Participants: the token of every speaker, each with the name or role the transcript gives them, if any; for a named speaker, only the role.
3. Topics discussed: the topics in the order they came up, each with its essential points.
4. Decisions: every decision taken, with the result of a vote when it is stated.
5. Action items: every task, with the person responsible when stated and the due date when mentioned.
6. Open points: questions left unresolved or postponed.

Answer with the minutes only, without an introduction or closing remarks.`;

/**
 * The user message: the recording's name, the speakers whose token shows a
 * name (if any) and the transcript lines.
 */
export function recordingSummaryInput(
  recordingName: string,
  transcriptLines: string[],
  namedSpeakers: RecordingSpeaker[] = [],
): string {
  const named = namedSpeakers.map(
    ({ number }) => `Speaker ${number}: ${speakerName(number, namedSpeakers)}`,
  );
  const speakers =
    named.length > 0 ? `\n\nNamed speakers:\n${named.join('\n')}` : '';
  return `Recording: ${recordingName}${speakers}\n\nTranscript:\n${transcriptLines.join('\n')}`;
}
