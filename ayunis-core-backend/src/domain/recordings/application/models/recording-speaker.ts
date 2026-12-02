import type { TranscriptTurn } from 'src/domain/transcriptions/domain/transcript-turns';

/**
 * A speaker of a recording's transcript: numbered as in the transcript, keyed
 * by the provider's label, and named once a manager named it.
 */
export interface RecordingSpeaker {
  number: number;
  label: string;
  name: string | null;
}

/** The labelled speakers of the turns, in order of their number. */
export function recordingSpeakers(
  turns: TranscriptTurn[],
  names: Map<string, string>,
): RecordingSpeaker[] {
  const speakers = new Map<string, RecordingSpeaker>();
  for (const { speakerId, speakerNumber } of turns) {
    if (speakerId === undefined || speakerNumber === undefined) continue;
    if (speakers.has(speakerId)) continue;
    speakers.set(speakerId, {
      number: speakerNumber,
      label: speakerId,
      name: names.get(speakerId) ?? null,
    });
  }
  return [...speakers.values()];
}

/** A speaker's name on one line, or null while unnamed or unknown. */
export function nameOfSpeaker(
  number: number,
  speakers: RecordingSpeaker[],
): string | null {
  const name = speakers.find((speaker) => speaker.number === number)?.name;
  return name ? name.replace(/\s+/g, ' ') : null;
}

/** What a speaker is called: its name, or "Speaker N" while unnamed. */
export function speakerName(
  number: number,
  speakers: RecordingSpeaker[],
): string {
  return nameOfSpeaker(number, speakers) ?? `Speaker ${number}`;
}

// A transcript line's speaker as `formatTurn` writes it, or a speaker token
// the summary prompt asks for. One pattern, so a name is never resolved again.
const SPEAKER_REFERENCE =
  /(?:^(\[[^\]\n]*\] )Speaker (\d+): )|(?:\{\{speaker:(\d+)\}\})/gm;

/**
 * Names the speakers in a recording's text: the speaker of every transcript
 * line and every `{{speaker:N}}` token. `format` adapts a name to the output,
 * e.g. escapes it for HTML.
 */
export function resolveSpeakerNames(
  text: string,
  speakers: RecordingSpeaker[],
  format: (name: string) => string = (name) => name,
): string {
  return text.replace(
    SPEAKER_REFERENCE,
    (_match, linePrefix?: string, lineNumber?: string, token?: string) => {
      const number = Number(lineNumber ?? token);
      const name = format(speakerName(number, speakers));
      return linePrefix === undefined ? name : `${linePrefix}${name}: `;
    },
  );
}
