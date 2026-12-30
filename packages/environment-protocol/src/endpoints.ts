import { z } from 'zod';

import { environmentManifestSchema } from './manifest';
import { protocolVersionSchema } from './version';

/**
 * Runner endpoints, relative to Core's `/api` prefix. The runner starts every
 * request. All except `register` authenticate with
 * `Authorization: Bearer <credential>`.
 *
 * | Endpoint                         | Request                  | Success                      |
 * | -------------------------------- | ------------------------ | ---------------------------- |
 * | `POST register`                  | `RegisterRequest`        | 200 `RegisterResponse`       |
 * | `POST sessions`                  | `OpenSessionRequest`     | 200 `OpenSessionResponse`    |
 * | `POST sessions/:sessionId/poll`  | `PollRequest`            | 200 `PollResponse`           |
 * | `POST sessions/:sessionId/messages` | `PostMessagesRequest` | 204                          |
 */
export const ENVIRONMENT_RUNNER_PATHS = {
  register: 'environment-runner/register',
  openSession: 'environment-runner/sessions',
  poll: (sessionId: string) =>
    `environment-runner/sessions/${encodeURIComponent(sessionId)}/poll`,
  postMessages: (sessionId: string) =>
    `environment-runner/sessions/${encodeURIComponent(sessionId)}/messages`,
} as const;

export const MAX_MESSAGES_PER_BATCH = 100;

/**
 * Upper bound for the JSON body of one `PostMessagesRequest`, in UTF-8 bytes.
 * Core and every proxy in front of it must accept bodies of this size; Core's
 * default JSON body limit (`HTTP_BODY_LIMIT`) is 5 MB. The runner never posts
 * a message that does not fit on its own (see `LongPollServerTransport`).
 */
export const MAX_POST_BODY_BYTES = 4 * 1024 * 1024;

const secretSchema = z.string().min(1).max(512);
const runnerVersionSchema = z.string().min(1).max(100);

export const registerRequestSchema = z.object({
  protocolVersion: protocolVersionSchema,
  runnerVersion: runnerVersionSchema,
  setupToken: secretSchema,
});

export const registerResponseSchema = z.object({
  environmentId: z.string().min(1),
  /** Replaces any earlier credential of the environment and ends its session. */
  credential: secretSchema,
});

/** Opening a session ends the environment's previous session. */
export const openSessionRequestSchema = z.object({
  protocolVersion: protocolVersionSchema,
  runnerVersion: runnerVersionSchema,
  manifest: environmentManifestSchema,
});

export const openSessionResponseSchema = z.object({
  sessionId: z.string().min(1).max(200),
});

/** The transports validate the full MCP message; this only checks the frame. */
const jsonRpcMessageSchema = z.looseObject({ jsonrpc: z.literal('2.0') });

/**
 * Each side numbers its messages from 1 per session, so a batch that is
 * delivered twice (a retried post, a poll answer lost on the way) is
 * recognised and skipped.
 */
export const sequencedMessageSchema = z.object({
  seq: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  message: jsonRpcMessageSchema,
});

function isStrictlyIncreasing(entries: readonly { seq: number }[]): boolean {
  return entries.every(
    (entry, index) => index === 0 || entry.seq > entries[index - 1].seq,
  );
}

const messageBatchSchema = z
  .array(sequencedMessageSchema)
  .max(MAX_MESSAGES_PER_BATCH)
  .refine(isStrictlyIncreasing, 'Message seq numbers must increase');

export const pollRequestSchema = z.object({
  /**
   * Highest `seq` the runner has received from Core, 0 before the first.
   * Core keeps every later message and sends it again until it is acknowledged.
   */
  ack: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
});

/** An empty batch means "poll again". */
export const pollResponseSchema = z.object({
  messages: messageBatchSchema,
});

export const postMessagesRequestSchema = z.object({
  messages: messageBatchSchema.min(1),
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type RegisterResponse = z.infer<typeof registerResponseSchema>;
export type OpenSessionRequest = z.infer<typeof openSessionRequestSchema>;
export type OpenSessionResponse = z.infer<typeof openSessionResponseSchema>;
export type SequencedMessage = z.infer<typeof sequencedMessageSchema>;
export type PollRequest = z.infer<typeof pollRequestSchema>;
export type PollResponse = z.infer<typeof pollResponseSchema>;
export type PostMessagesRequest = z.infer<typeof postMessagesRequestSchema>;
