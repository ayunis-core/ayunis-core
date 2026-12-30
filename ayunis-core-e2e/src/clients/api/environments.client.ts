import type { APIRequestContext, APIResponse } from "@playwright/test";
import { config } from "../../config";
import type {
  AccessibleEnvironmentResponseDto,
  EnvironmentAssignmentsDto,
  EnvironmentConfirmationsDto,
  EnvironmentResponseDto,
  EnvironmentWithSetupTokenResponseDto,
  TextMessageContentResponseDto,
  ToolResultMessageContentResponseDto,
  ToolUseMessageContentResponseDto,
} from "../generated/ayunisCoreAPI.schemas";
import { generatedApi } from "./generated-api";
import { createChat } from "./memory.client";
import { getThread, sendThreadMessage } from "./threads.client";

/** The mock model requests the offered environment the text names. */
export const REQUEST_ENVIRONMENT_PROMPT = "E2E request environment: ";

/** The mock model activates the skill the slug names. */
export const USE_SKILL_PROMPT = "E2E use skill: ";

export function createEnvironment(
  api: APIRequestContext,
  name: string,
): Promise<EnvironmentWithSetupTokenResponseDto> {
  return generatedApi.environmentsControllerCreate({ name }, { api });
}

export function getEnvironment(
  api: APIRequestContext,
  environmentId: string,
): Promise<EnvironmentResponseDto> {
  return generatedApi.environmentsControllerGet(environmentId, { api });
}

export function assignEnvironment(
  api: APIRequestContext,
  environmentId: string,
  assignments: EnvironmentAssignmentsDto,
): Promise<EnvironmentResponseDto> {
  return generatedApi.environmentsControllerUpdate(
    environmentId,
    { assignments },
    { api },
  );
}

export function setEnvironmentInstructions(
  api: APIRequestContext,
  environmentId: string,
  instructions: string,
): Promise<EnvironmentResponseDto> {
  return generatedApi.environmentsControllerUpdate(
    environmentId,
    { instructions },
    { api },
  );
}

export function setEnvironmentConfirmations(
  api: APIRequestContext,
  environmentId: string,
  confirmations: EnvironmentConfirmationsDto,
): Promise<EnvironmentResponseDto> {
  return generatedApi.environmentsControllerUpdate(
    environmentId,
    { confirmations },
    { api },
  );
}

export function deleteEnvironment(
  api: APIRequestContext,
  environmentId: string,
): Promise<void> {
  return generatedApi.environmentsControllerDelete(environmentId, { api });
}

export function disconnectEnvironment(
  api: APIRequestContext,
  environmentId: string,
): Promise<EnvironmentResponseDto> {
  return generatedApi.environmentsControllerDisconnect(environmentId, { api });
}

/** The environments the signed-in user may use in chats. */
export function listAccessibleEnvironments(
  api: APIRequestContext,
): Promise<AccessibleEnvironmentResponseDto[]> {
  return generatedApi.accessibleEnvironmentsControllerList({ api });
}

export function requestAccessibleEnvironments(
  api: APIRequestContext,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/accessible-environments`);
}

export function requestEnvironment(
  api: APIRequestContext,
  environmentId: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/environments/${environmentId}`);
}

export function requestEnvironments(
  api: APIRequestContext,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/environments`);
}

/**
 * Raw responses of every environment admin route, for asserting the status a
 * principal gets: list, create, get, update (also of the confirmations), new
 * setup token, disconnect, delete.
 */
export function requestEnvironmentRoutes(
  api: APIRequestContext,
  environmentId: string,
  apiURL = config.apiURL,
): Promise<APIResponse[]> {
  const base = `${apiURL}/api/environments`;
  return Promise.all([
    api.get(base),
    api.post(base, { data: { name: `Probe ${Date.now()}` } }),
    api.get(`${base}/${environmentId}`),
    api.patch(`${base}/${environmentId}`, {
      data: {
        name: "Taken over",
        confirmations: { fileChanges: true, commands: true, pluginTools: [] },
      },
    }),
    api.post(`${base}/${environmentId}/setup-token`),
    api.post(`${base}/${environmentId}/disconnect`),
    api.delete(`${base}/${environmentId}`),
  ]);
}

/**
 * Asks the mock model in a new chat for the environment the text names.
 * `requested`: the run ended holding `request_environment` for the user's
 * confirmation; otherwise `reply` is the model's answer, which lists the
 * environments the run offered.
 */
export function askForEnvironment(
  api: APIRequestContext,
  text: string,
  apiURL = config.apiURL,
): Promise<{ requested: boolean; reply: string }> {
  return askInNewChat(api, `${REQUEST_ENVIRONMENT_PROMPT}${text}`, apiURL);
}

/**
 * Has the mock model activate the skill with that slug in a new chat; it
 * requests the environment the activation names (see
 * mock-skill-environment-response.ts). `requested`: the run ended holding
 * `request_environment`; otherwise `reply` is
 * `skill-environment::activated=<activation result>`.
 */
export function useSkillInNewChat(
  api: APIRequestContext,
  skillSlug: string,
  apiURL = config.apiURL,
): Promise<{ requested: boolean; reply: string }> {
  return askInNewChat(api, `${USE_SKILL_PROMPT}${skillSlug}`, apiURL);
}

async function askInNewChat(
  api: APIRequestContext,
  text: string,
  apiURL: string,
): Promise<{ requested: boolean; reply: string }> {
  const threadId = await createChat(api);
  const response = await api.post(`${apiURL}/api/runs/send-message`, {
    multipart: { threadId, text, streaming: "true" },
  });
  const body = await response.text();
  if (!response.ok()) {
    throw new Error(`Run failed (${response.status()}): ${body}`);
  }
  const answer = (await getThread(api, threadId)).messages.at(-1);
  const content = answer?.role === "assistant" ? answer.content : [];
  return {
    requested: content.some(
      (part) =>
        part.type === "tool_use" &&
        (part as ToolUseMessageContentResponseDto).name ===
          "request_environment" &&
        (part as ToolUseMessageContentResponseDto).requiresConfirmation,
    ),
    reply: content
      .filter((part) => part.type === "text")
      .map((part) => (part as TextMessageContentResponseDto).text)
      .join(""),
  };
}

/** The mock model calls the attached environment's tool the JSON names. */
export function useEnvironmentPrompt(
  tool: string,
  args: Record<string, unknown>,
  pauseMs?: number,
): string {
  return `E2E use environment: ${JSON.stringify({
    tool,
    arguments: args,
    ...(pauseMs !== undefined && { pauseMs }),
  })}`;
}

/** The mock model answers with the system prompt's environment section. */
export const SHOW_ENVIRONMENT_INSTRUCTIONS_PROMPT =
  "E2E show environment instructions";

/** Sends a message to the chat and returns the text of the reply. */
export async function sendToChat(
  api: APIRequestContext,
  threadId: string,
  text: string,
  apiURL = config.apiURL,
): Promise<string> {
  const response = await sendThreadMessage(api, threadId, text, apiURL);
  if (!response.ok()) {
    throw new Error(`Run failed (${response.status()}): ${await response.text()}`);
  }
  return lastReply(api, threadId);
}

async function lastReply(
  api: APIRequestContext,
  threadId: string,
): Promise<string> {
  const answer = (await getThread(api, threadId)).messages.at(-1);
  const content = answer?.role === "assistant" ? answer.content : [];
  return content
    .filter((part) => part.type === "text")
    .map((part) => (part as TextMessageContentResponseDto).text)
    .join("");
}

/**
 * Allows the `request_environment` call the chat's last reply waits on, as
 * the confirmation card does, and returns the reply of the run that follows.
 */
export async function allowRequestedEnvironment(
  api: APIRequestContext,
  threadId: string,
  apiURL = config.apiURL,
): Promise<string> {
  const answer = (await getThread(api, threadId)).messages.at(-1);
  const request = (answer?.content ?? []).find(
    (part) =>
      part.type === "tool_use" &&
      (part as ToolUseMessageContentResponseDto).name === "request_environment",
  ) as ToolUseMessageContentResponseDto | undefined;
  if (!request) throw new Error("The chat waits on no request_environment");
  const response = await api.post(`${apiURL}/api/runs/send-message`, {
    multipart: {
      threadId,
      streaming: "true",
      decisions: JSON.stringify([
        { toolCallId: request.id, approved: true, alwaysAllow: false },
      ]),
    },
  });
  if (!response.ok()) {
    throw new Error(`Decision failed (${response.status()}): ${await response.text()}`);
  }
  return lastReply(api, threadId);
}

/** The results the chat stored for calls of the environment's tools. */
export async function environmentToolResults(
  api: APIRequestContext,
  threadId: string,
): Promise<ToolResultMessageContentResponseDto[]> {
  const { messages } = await getThread(api, threadId);
  return messages
    .flatMap((message): { type: string }[] => message.content)
    .filter(
      (part): part is ToolResultMessageContentResponseDto =>
        part.type === "tool_result" &&
        (part as ToolResultMessageContentResponseDto).toolName.startsWith(
          "environment__",
        ),
    );
}
