import type {
  ProviderChunk,
  ProviderRequest,
  ToolResultContent,
  ToolSchema,
} from '@ayunis/inference';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';

const PROMPT_PREFIX = 'E2E request environment: ';
const REQUEST_ENVIRONMENT = 'request_environment';
const CALL_ID_PREFIX = 'mock-request-environment-';
/** Catalog keys are the name followed by the start of the id in parentheses. */
const KEY_ID_SUFFIX = / \([0-9a-f]{8}\)$/;

/**
 * "E2E request environment: <text>" requests the first environment
 * `request_environment` offers whose name (its catalog key without the id
 * part) the text contains, as a model asks
 * for the environment a request needs, and then answers with the result:
 * `environment-request::<result>`. When no offered environment is named it
 * answers `environment-unavailable::requestable=<names>` with the
 * catalog keys the run offers (`none` for an empty catalog).
 */
export function mockRequestEnvironmentResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (!userText.startsWith(PROMPT_PREFIX)) return null;
  const result = requestResultSinceLastUserMessage(request);
  if (result) return mockTextResponse(`environment-request::${result.result}`);
  const requestable = requestableEnvironments(request);
  const name = requestable.find((key) =>
    userText.includes(key.replace(KEY_ID_SUFFIX, '')),
  );
  if (!name) {
    return mockTextResponse(
      `environment-unavailable::requestable=${requestable.join(',') || 'none'}`,
    );
  }
  return mockToolCallResponse(CALL_ID_PREFIX, REQUEST_ENVIRONMENT, { name });
}

function requestableEnvironments(request: ProviderRequest): string[] {
  const tool = request.tools.find(({ name }) => name === REQUEST_ENVIRONMENT);
  return tool ? environmentNames(tool) : [];
}

function environmentNames(tool: ToolSchema): string[] {
  const parameters = tool.parameters as {
    properties?: { name?: { enum?: string[] } };
  };
  return parameters.properties?.name?.enum ?? [];
}

function requestResultSinceLastUserMessage(
  request: ProviderRequest,
): ToolResultContent | undefined {
  const lastUser = request.messages.findLastIndex(
    (message) => message.role === 'user',
  );
  return request.messages
    .slice(lastUser + 1)
    .flatMap((message) => message.content)
    .find(
      (part): part is ToolResultContent =>
        part.type === 'tool_result' &&
        part.toolCallId.startsWith(CALL_ID_PREFIX),
    );
}
