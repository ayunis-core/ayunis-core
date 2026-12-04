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

Begin your answer with one line "# " followed by the title of the meeting: a few words saying what it was about, in the language of the transcript, at most 80 characters, without a date and without speaker tokens or names.

Below the title, answer in Markdown with exactly these sections, in this order, each as a level-2 heading written in the language of the transcript:
1. Subject: the purpose of the meeting in one or two sentences.
2. Participants: the token of every speaker, each with the name or role the transcript gives them, if any; for a named speaker, only the role.
3. Topics discussed: the topics in the order they came up, each with its essential points.
4. Decisions: every decision taken, with the result of a vote when it is stated.
5. Action items: every task, with the person responsible when stated and the due date when mentioned.
6. Open points: questions left unresolved or postponed.

Answer with the title line and the minutes only, without an introduction or closing remarks.`;

/**
 * The user message: the recording's name, the speakers whose token shows a
 * name (if any) and the transcript lines. A placeholder name tells the model
 * nothing and is left out (null).
 */
export function recordingSummaryInput(
  recordingName: string | null,
  transcriptLines: string[],
  namedSpeakers: RecordingSpeaker[] = [],
): string {
  const named = namedSpeakers.map(
    ({ number }) => `Speaker ${number}: ${speakerName(number, namedSpeakers)}`,
  );
  const parts = [
    recordingName === null ? null : `Recording: ${recordingName}`,
    named.length > 0 ? `Named speakers:\n${named.join('\n')}` : null,
    `Transcript:\n${transcriptLines.join('\n')}`,
  ];
  return parts.filter((part) => part !== null).join('\n\n');
}

export const RECORDING_TITLE_MAX_LENGTH = 80;

const SPEAKER_TOKEN = /\{\{\s*speaker\s*:/i;

/**
 * Splits the title line the instructions ask for off the model's answer: only
 * a level-1 heading as the first non-empty line counts, and it is removed even
 * when it holds no usable title, so the stored minutes start with their first
 * section. The title is trimmed and cut to `RECORDING_TITLE_MAX_LENGTH`
 * characters; an empty one, or one that refers to a speaker by token, is null.
 */
export function splitRecordingSummaryTitle(answer: string): {
  title: string | null;
  summary: string;
} {
  const lines = answer.split(/\r?\n/);
  const first = lines.findIndex((line) => line.trim() !== '');
  const heading = first === -1 ? null : headingText(lines[first]);
  if (heading === null) return { title: null, summary: answer.trim() };
  return {
    title: usableTitle(heading),
    summary: lines
      .slice(first + 1)
      .join('\n')
      .trim(),
  };
}

function headingText(line: string): string | null {
  const text = line.trimStart();
  if (!text.startsWith('#')) return null;
  const rest = text.slice(1);
  return rest === '' || rest.startsWith(' ') || rest.startsWith('\t')
    ? rest.trim()
    : null;
}

function usableTitle(heading: string): string | null {
  const title = Array.from(heading)
    .slice(0, RECORDING_TITLE_MAX_LENGTH)
    .join('')
    .trimEnd();
  return title && !SPEAKER_TOKEN.test(title) ? title : null;
}
