import type {
  ProviderChunk,
  ProviderRequest,
  ToolSchema,
} from '@ayunis/inference';
import { mockToolCallResponse } from './mock-chunk-responses';

const ACTIVATE_MCP = 'activate_mcp';
const CALL_ID_PREFIX = 'mock-activate-mcp-';

/**
 * Activates the integrations `activate_mcp` offers whose name the user's
 * message contains, as a model activates the integration a request needs
 * before calling its tools. Once this turn has activated integrations, the
 * scripted response follows, so a tool that is still not offered (the
 * integration could not be reached) does not trigger a second activation.
 */
export function mockActivateMcpFirst(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (activatedSinceLastUserMessage(request)) return null;
  const integrations = activatableIntegrations(request).filter((key) =>
    userText.includes(key),
  );
  if (integrations.length === 0) return null;
  return mockToolCallResponse(CALL_ID_PREFIX, ACTIVATE_MCP, { integrations });
}

/** The catalog keys `activate_mcp` accepts, empty when the run does not offer it. */
export function activatableIntegrations(request: ProviderRequest): string[] {
  const activateMcp = request.tools.find((tool) => tool.name === ACTIVATE_MCP);
  return activateMcp ? integrationKeys(activateMcp) : [];
}

function activatedSinceLastUserMessage(request: ProviderRequest): boolean {
  const lastUser = request.messages.findLastIndex(
    (message) => message.role === 'user',
  );
  return request.messages
    .slice(lastUser + 1)
    .flatMap((message) => message.content)
    .some(
      (part) =>
        part.type === 'tool_result' &&
        part.toolCallId.startsWith(CALL_ID_PREFIX),
    );
}

function integrationKeys(activateMcp: ToolSchema): string[] {
  const integrations = (activateMcp.parameters as IntegrationsSchema).properties
    ?.integrations;
  return integrations?.items?.enum ?? [];
}

interface IntegrationsSchema {
  properties?: { integrations?: { items?: { enum?: string[] } } };
}
