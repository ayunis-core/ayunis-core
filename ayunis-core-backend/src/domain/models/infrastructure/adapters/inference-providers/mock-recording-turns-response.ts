import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';
import { mockCitationLabel } from './mock-citation-label';
import { mockLoadToolsFirst } from './mock-load-tools-response';

const PREFIX = 'E2E list turns';
const TOOL_NAME = 'recording_list_turns';
const CALL_ID_PREFIX = 'mock-recording-list-turns-';

interface RecordingTurns {
  recordingName?: string;
  turns: {
    chunkId?: string;
    start: string;
    speaker?: string;
    text: string;
  }[];
  fromSeconds?: number;
}

/**
 * `E2E list turns: <JSON arguments>` calls recording_list_turns, then answers
 * `recording-turns::<count>`, one cited `- <start> <speaker>: <text>` line
 * per turn and `recording-turns::from <fromSeconds>` when cut off, or
 * `recording-turns::unavailable` without the tool.
 */
export function mockRecordingTurnsResponse(
  request: ProviderRequest,
  prompt: string,
): AsyncIterable<ProviderChunk> | null {
  if (!prompt.startsWith(PREFIX)) return null;
  const loading = mockLoadToolsFirst(request, TOOL_NAME);
  if (loading) return loading;
  if (!request.tools.some((tool) => tool.name === TOOL_NAME)) {
    return mockTextResponse('recording-turns::unavailable');
  }
  const lastUser = request.messages.findLastIndex(
    (message) => message.role === 'user',
  );
  const result = request.messages
    .slice(lastUser + 1)
    .flatMap((message) => message.content)
    .find(
      (part) =>
        part.type === 'tool_result' &&
        part.toolCallId.startsWith(CALL_ID_PREFIX),
    );
  if (result?.type !== 'tool_result') {
    return mockToolCallResponse(
      CALL_ID_PREFIX,
      TOOL_NAME,
      turnsArguments(prompt),
    );
  }
  return mockTextResponse(answer(result.result));
}

function turnsArguments(prompt: string): Record<string, unknown> {
  const json = prompt.slice(PREFIX.length).replace(/^:\s*/, '').trim();
  return json ? (JSON.parse(json) as Record<string, unknown>) : {};
}

function answer(toolResult: string): string {
  let listed: RecordingTurns;
  try {
    listed = JSON.parse(toolResult) as RecordingTurns;
  } catch {
    return `recording-turns::failed ${toolResult}`;
  }
  if (!Array.isArray(listed.turns)) {
    return `recording-turns::failed ${toolResult}`;
  }
  const label = mockCitationLabel(listed.recordingName ?? '', 'Recording');
  const citation = (chunkId?: string) =>
    chunkId ? ` {{source:${chunkId}|${label}}}` : '';
  return [
    `recording-turns::${listed.turns.length}`,
    ...listed.turns.map(
      (turn) =>
        `- ${turn.start} ${turn.speaker ?? '?'}: ${turn.text}${citation(turn.chunkId)}`,
    ),
    ...(listed.fromSeconds === undefined
      ? []
      : [`recording-turns::from ${listed.fromSeconds}`]),
  ].join('\n');
}
