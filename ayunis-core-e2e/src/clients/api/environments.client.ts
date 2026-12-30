import type { APIRequestContext, APIResponse } from "@playwright/test";
import { config } from "../../config";
import type {
  AccessibleEnvironmentResponseDto,
  EnvironmentAssignmentsDto,
  EnvironmentResponseDto,
  EnvironmentWithSetupTokenResponseDto,
  TextMessageContentResponseDto,
  ToolUseMessageContentResponseDto,
} from "../generated/ayunisCoreAPI.schemas";
import { generatedApi } from "./generated-api";
import { createChat } from "./memory.client";
import { getThread } from "./threads.client";

/** The mock model requests the offered environment the text names. */
export const REQUEST_ENVIRONMENT_PROMPT = "E2E request environment: ";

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
 * principal gets: list, create, get, update, new setup token, disconnect,
 * delete.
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
    api.patch(`${base}/${environmentId}`, { data: { name: "Taken over" } }),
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
export async function askForEnvironment(
  api: APIRequestContext,
  text: string,
  apiURL = config.apiURL,
): Promise<{ requested: boolean; reply: string }> {
  const threadId = await createChat(api);
  const response = await api.post(`${apiURL}/api/runs/send-message`, {
    multipart: {
      threadId,
      text: `${REQUEST_ENVIRONMENT_PROMPT}${text}`,
      streaming: "true",
    },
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
