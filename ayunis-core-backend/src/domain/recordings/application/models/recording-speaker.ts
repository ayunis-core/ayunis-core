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
