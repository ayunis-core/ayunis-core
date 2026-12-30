import type { ProviderChunk } from '@ayunis/inference';
import { mockStreamedTextResponse } from './mock-chunk-responses';

const PROMPT = 'E2E answer with:\n';

/**
 * Answers with the Markdown that follows the trigger, line by line, so a
 * spec brings its own answer, e.g. one with visuals.
 */
export function mockScriptedAnswerResponse(
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  // The run request is a form, which sends line breaks as CRLF.
  const text = userText.replaceAll('\r\n', '\n');
  return text.startsWith(PROMPT)
    ? mockStreamedTextResponse(text.slice(PROMPT.length))
    : null;
}
