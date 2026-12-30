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

interface SequencedMessage {
  seq: number;
  message: {
    jsonrpc: "2.0";
    id?: number | string;
    method?: string;
    params?: Record<string, unknown>;
  };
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
  ack = 0,
): Promise<APIResponse> {
  return publicApi.post(`${BASE}/sessions/${sessionId}/poll`, {
    headers: { authorization: `Bearer ${credential}` },
    data: { ack },
  });
}

function postRunnerMessages(
  publicApi: APIRequestContext,
  credential: string,
  sessionId: string,
  messages: SequencedMessage[],
): Promise<APIResponse> {
  return publicApi.post(`${BASE}/sessions/${sessionId}/messages`, {
    headers: { authorization: `Bearer ${credential}` },
    data: { messages },
  });
}

export interface FakeRunner {
  /** Ends the poll loop; Core then shows the environment offline. */
  stop(): void;
}

/**
 * A runner that registers with the setup token, opens a session with the
 * manifest and keeps a poll open, so the environment stays online for the
 * whole test. It answers Core's MCP `initialize` and lists the manifest's
 * tools: enough for Core to offer the environment and its tools, not to run
 * them (the real runner in environment-runner-container.client.ts does).
 */
export async function connectFakeRunner(
  publicApi: APIRequestContext,
  setupToken: string,
  manifest: RunnerManifest,
): Promise<FakeRunner> {
  const credential = await registerRunner(publicApi, setupToken);
  const opened = await openRunnerSession(publicApi, credential, manifest);
  if (!opened.ok()) {
    throw new Error(`open session answered ${opened.status()}`);
  }
  const { sessionId } = (await opened.json()) as { sessionId: string };
  let stopped = false;
  let ack = 0;
  let sent = 0;
  const results: Record<string, (message: SequencedMessage["message"]) => unknown> = {
    initialize: (message) => ({
      protocolVersion: message.params?.protocolVersion,
      capabilities: { tools: {} },
      serverInfo: { name: "e2e-fake-runner", version: "e2e" },
    }),
    "tools/list": () => ({
      tools: manifest.tools.map(({ name, description }) => ({
        name,
        description,
        inputSchema: { type: "object" },
      })),
    }),
  };
  const answer = async (message: SequencedMessage["message"]) => {
    const result = message.method && results[message.method];
    if (!result || message.id === undefined) return;
    sent += 1;
    await postRunnerMessages(publicApi, credential, sessionId, [
      {
        seq: sent,
        message: {
          jsonrpc: "2.0",
          id: message.id,
          result: result(message),
        } as SequencedMessage["message"],
      },
    ]);
  };
  const loop = async () => {
    while (!stopped) {
      const response = await pollRunnerSession(
        publicApi,
        credential,
        sessionId,
        ack,
      );
      if (!response.ok()) return;
      const { messages } = (await response.json()) as {
        messages: SequencedMessage[];
      };
      for (const { seq, message } of messages) {
        if (seq <= ack) continue;
        ack = seq;
        await answer(message);
      }
    }
  };
  // A poll still held when the test's request context is disposed fails;
  // the runner is gone by then anyway.
  void loop().catch(() => undefined);
  return {
    stop: () => {
      stopped = true;
    },
  };
}
