import { RECORDING_SPEAKER_NAME_MAX_LENGTH } from 'src/domain/recordings/application/models/recording-speaker.model';

/**
 * Asks for the names the transcript states for its speakers. The user message
 * is the summary's (`recordingSummaryInput` without named speakers). The mock
 * inference provider recognizes the call by the first sentence.
 */
export const RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS = `You find the names of the speakers of a meeting in its transcript.

Each transcript line has a time range and a speaker label such as "Speaker 1" or "Speaker 2". A speaker has a name only when the transcript states it: they introduce themselves, another speaker addresses them by name, or another speaker clearly names them. Give that name as it is said, for example "Herr Müller" or "Anna Weber", without adding or completing anything.

When the transcript does not state a speaker's name with certainty, give none. Never guess, never derive a name from the voice, the topic or the recording's name, and never give a role or function such as "Vorsitzende" or "chair" as a name. People who are only mentioned and do not speak are no speakers.

Answer with one JSON object and nothing else. Its keys are the numbers of the speaker labels, its values the speaker's name or null, for example {"1": "Anna Weber", "2": null}.`;

/**
 * The names of the reply by speaker number, for the given speakers only.
 * Whitespace is collapsed; a name that is empty or longer than a person may
 * type is dropped, and so is a reply that is not one JSON object.
 */
export function parseSpeakerSuggestions(
  reply: string,
  speakerNumbers: ReadonlySet<number>,
): Map<number, string> {
  const names = new Map<number, string>();
  for (const [key, value] of Object.entries(jsonObjectOf(reply))) {
    if (!/^\d+$/.test(key) || typeof value !== 'string') continue;
    const number = Number(key);
    const name = value.replace(/\s+/g, ' ').trim();
    if (!speakerNumbers.has(number)) continue;
    if (name.length === 0 || name.length > RECORDING_SPEAKER_NAME_MAX_LENGTH)
      continue;
    names.set(number, name);
  }
  return names;
}

// Models wrap JSON in a code fence now and then, so the object is taken from
// its first opening to its last closing brace.
function jsonObjectOf(reply: string): Record<string, unknown> {
  const start = reply.indexOf('{');
  const end = reply.lastIndexOf('}');
  if (start === -1 || end < start) return {};
  try {
    const parsed: unknown = JSON.parse(reply.slice(start, end + 1));
    return typeof parsed === 'object' &&
      parsed !== null &&
      !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
