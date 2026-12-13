import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';
import { mockLoadToolsFirst } from './mock-load-tools-response';

const PREFIX = 'E2E list recordings';
const TOOL_NAME = 'recording_list';
const CALL_ID = 'mock-recording-list';
const USAGE = { inputTokens: 0, outputTokens: 0 } as const;

interface RecordingList {
  recordings: { recordingId: string; name: string; uploadedAt: string }[];
  note?: string;
}

/**
 * `E2E list recordings` calls recording_list, optionally with the JSON
 * arguments after a colon, then answers `recording-list::<count>`, one
 * `- <name> (<recordingId>)` line per recording and `recording-list::more`
 * when the list was cut off, or `recording-list::unavailable` without the
 * tool.
 */
export function mockRecordingListResponse(
  request: ProviderRequest,
  prompt: string,
): AsyncIterable<ProviderChunk> | null {
  if (!prompt.startsWith(PREFIX)) return null;
  const loading = mockLoadToolsFirst(request, TOOL_NAME);
  if (loading) return loading;
  if (!request.tools.some((tool) => tool.name === TOOL_NAME)) {
    return textResponse('recording-list::unavailable');
  }
  const lastUser = request.messages.findLastIndex(
    (message) => message.role === 'user',
  );
  const result = request.messages
    .slice(lastUser + 1)
    .flatMap((message) => message.content)
    .find((part) => part.type === 'tool_result' && part.toolCallId === CALL_ID);
  if (result?.type !== 'tool_result') {
    return toolCallResponse(listArguments(prompt));
  }
  return textResponse(answer(result.result));
}

function listArguments(prompt: string): Record<string, unknown> {
  const json = prompt.slice(PREFIX.length).replace(/^:\s*/, '').trim();
  return json ? (JSON.parse(json) as Record<string, unknown>) : {};
}

function answer(toolResult: string): string {
  let list: RecordingList;
  try {
    list = JSON.parse(toolResult) as RecordingList;
  } catch {
    return `recording-list::failed ${toolResult}`;
  }
  if (!Array.isArray(list.recordings)) {
    return `recording-list::failed ${toolResult}`;
  }
  return [
    `recording-list::${list.recordings.length}`,
    ...list.recordings.map(
      (recording) => `- ${recording.name} (${recording.recordingId})`,
    ),
    ...(list.note ? ['recording-list::more'] : []),
  ].join('\n');
}

async function* toolCallResponse(
  input: Record<string, unknown>,
): AsyncIterable<ProviderChunk> {
  await new Promise((resolve) => setTimeout(resolve, 40));
  yield {
    toolCallDeltas: [
      {
        index: 0,
        id: CALL_ID,
        name: TOOL_NAME,
        argumentsDelta: JSON.stringify(input),
      },
    ],
    finishReason: 'tool_calls',
    usage: USAGE,
  };
}

async function* textResponse(text: string): AsyncIterable<ProviderChunk> {
  await new Promise((resolve) => setTimeout(resolve, 40));
  yield { textDelta: text, finishReason: 'stop', usage: USAGE };
}
