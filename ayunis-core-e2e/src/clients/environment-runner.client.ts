import type { APIRequestContext, APIResponse } from "@playwright/test";

/**
 * The runner side of the environment runner protocol
 * (`@ayunis/environment-protocol`). Its endpoints are not part of the OpenAPI
 * document, so they have no generated client.
 */
const PROTOCOL_VERSION = 1;
const BASE = "/api/environment-runner";

export interface RunnerManifest {
  capabilities: { files: "read-only" | "read-write"; shell: boolean };
  tools: { name: string; title?: string; description?: string }[];
  instructions: string | null;
  skills: { name: string; description: string; path: string }[];
  invalidItems: {
    kind: "plugin" | "skill";
    name?: string;
    path: string;
    reason: string;
  }[];
  warnings?: { name?: string; path: string; message: string }[];
}

export async function registerRunner(
  publicApi: APIRequestContext,
  setupToken: string,
): Promise<string> {
  const response = await publicApi.post(`${BASE}/register`, {
    data: {
      protocolVersion: PROTOCOL_VERSION,
      runnerVersion: "e2e",
      setupToken,
    },
  });
  if (!response.ok()) {
    throw new Error(`register answered ${response.status()}`);
  }
  return ((await response.json()) as { credential: string }).credential;
}

export function openRunnerSession(
  publicApi: APIRequestContext,
  credential: string,
  manifest: RunnerManifest,
): Promise<APIResponse> {
  return publicApi.post(`${BASE}/sessions`, {
    headers: { authorization: `Bearer ${credential}` },
    data: { protocolVersion: PROTOCOL_VERSION, runnerVersion: "e2e", manifest },
  });
}

/**
 * One long poll. Core queues its MCP `initialize` when the session opens, so
 * the first poll returns at once and the runner counts as online for a minute.
 */
export function pollRunnerSession(
  publicApi: APIRequestContext,
  credential: string,
  sessionId: string,
): Promise<APIResponse> {
  return publicApi.post(`${BASE}/sessions/${sessionId}/poll`, {
    headers: { authorization: `Bearer ${credential}` },
    data: { ack: 0 },
  });
}
