import type {
  ProviderChunk,
  ProviderRequest,
  ToolResultContent,
} from '@ayunis/inference';
import { mockLoadToolsFirst } from './mock-load-tools-response';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';

const PROMPT_PREFIX = 'E2E use skill: ';
const ACTIVATE_SKILL = 'activate_skill';
const REQUEST_ENVIRONMENT = 'request_environment';
const ENVIRONMENT_TOOL_PREFIX = 'environment__';
const CALL_ID_PREFIX = 'mock-skill-environment-';

/**
 * "E2E use skill: <slug>" activates that skill as a model does. When the
 * activation result names an environment `request_environment` offers, it
 * requests that one and, once the user decided, answers
 * `skill-environment::requested=<result>::tools=<environment tools>` with
 * the environment tools the run offers then (`none` without any). Otherwise
 * it answers `skill-environment::activated=<activation result>`.
 */
export function mockSkillEnvironmentResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (!userText.startsWith(PROMPT_PREFIX)) return null;
  const requested = resultSinceLastUserMessage(request, REQUEST_ENVIRONMENT);
  if (requested) {
    const tools = request.tools
      .map(({ name }) => name)
      .filter((name) => name.startsWith(ENVIRONMENT_TOOL_PREFIX));
    return mockTextResponse(
      `skill-environment::requested=${requested.result}::tools=${tools.join(',') || 'none'}`,
    );
  }
  const activated = resultSinceLastUserMessage(request, ACTIVATE_SKILL);
  if (!activated) {
    return (
      mockLoadToolsFirst(request, ACTIVATE_SKILL) ??
      mockToolCallResponse(CALL_ID_PREFIX, ACTIVATE_SKILL, {
        skill_slug: userText.slice(PROMPT_PREFIX.length).trim(),
      })
    );
  }
  const name = requestableEnvironments(request).find((key) =>
    activated.result.includes(JSON.stringify(key)),
  );
  return name
    ? mockToolCallResponse(CALL_ID_PREFIX, REQUEST_ENVIRONMENT, { name })
    : mockTextResponse(`skill-environment::activated=${activated.result}`);
}

function requestableEnvironments(request: ProviderRequest): string[] {
  const tool = request.tools.find(({ name }) => name === REQUEST_ENVIRONMENT);
  const parameters = tool?.parameters as
    { properties?: { name?: { enum?: string[] } } } | undefined;
  return parameters?.properties?.name?.enum ?? [];
}

function resultSinceLastUserMessage(
  request: ProviderRequest,
  toolName: string,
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
        part.toolName === toolName &&
        part.toolCallId.startsWith(CALL_ID_PREFIX),
    );
}
