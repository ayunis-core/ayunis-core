import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';

const QUOTE_RECORDING_PROMPT = 'E2E quote recording speakers';
const USAGE = { inputTokens: 0, outputTokens: 0 } as const;
const TRANSCRIPT_SPEAKER = /^\[[^\]\n]*\] ([^:\n]+): /gm;
const SUMMARY = /<summary template="([^"]*)">([\s\S]*?)<\/summary>/g;

/**
 * Answers the trigger with how the recording a chat is about names its
 * speakers, read from the system prompt, so E2E can prove what reaches the
 * model: `recording-speakers::<transcript speakers>` followed by
 * `|<template>: <summary on one line>` per set of minutes.
 */
export function mockQuoteRecordingSpeakersResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (userText !== QUOTE_RECORDING_PROMPT) return null;
  const recording =
    /<recording_under_discussion>([\s\S]*?)<\/recording_under_discussion>/.exec(
      request.instructions,
    )?.[1];
  if (!recording) return textResponse('recording-speakers::none');
  const transcript =
    /<transcript>([\s\S]*?)<\/transcript>/.exec(recording)?.[1] ?? '';
  const speakers = new Set(
    [...transcript.matchAll(TRANSCRIPT_SPEAKER)].map((match) => match[1]),
  );
  const summaries = [...recording.matchAll(SUMMARY)].map(
    ([, template, content]) =>
      `|${template}: ${content.trim().replace(/\s+/g, ' ')}`,
  );
  return textResponse(
    `recording-speakers::${[...speakers].join(', ')}${summaries.join('')}`,
  );
}

async function* textResponse(text: string): AsyncIterable<ProviderChunk> {
  await new Promise((resolve) => setTimeout(resolve, 40));
  yield { textDelta: text, finishReason: 'stop', usage: USAGE };
}
