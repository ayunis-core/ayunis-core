import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';
import { mockTextResponse } from './mock-chunk-responses';

// The first sentence of the recordings module's speaker suggestion
// instructions (RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS).
const SPEAKER_SUGGESTION_INSTRUCTIONS =
  'You find the names of the speakers of a meeting in its transcript.';
const TRANSCRIPT_LINE = /^\[[^\]\n]*\] Speaker (\d+): (.*)$/gm;
const SELF_INTRODUCTION =
  /\b(?:[Mm]ein Name ist|[Mm]y name is) ((?:Herr |Frau |Dr\. )?\p{Lu}[\p{L}'-]*(?: \p{Lu}[\p{L}'-]*)*)/u;

/**
 * Answers a recording's speaker name suggestion like a model would: every
 * speaker of the transcript with the name of their first self-introduction
 * ("Mein Name ist Anna Weber", "My name is …"), the others with null. So a
 * speaker gets a suggestion only when the transcript states their name.
 */
export function mockRecordingSpeakerSuggestionResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (!request.instructions.startsWith(SPEAKER_SUGGESTION_INSTRUCTIONS)) {
    return null;
  }
  const names: Record<string, string | null> = {};
  for (const [, number, text] of userText.matchAll(TRANSCRIPT_LINE)) {
    names[number] ??= SELF_INTRODUCTION.exec(text)?.[1] ?? null;
  }
  return mockTextResponse(JSON.stringify(names));
}
