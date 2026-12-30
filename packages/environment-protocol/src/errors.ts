import { z } from 'zod';

/**
 * HTTP status Core answers with for each error code. Any other failure (a 404
 * while the feature is off, 5xx, network errors) is transient: the runner
 * retries with {@link RECONNECT_BACKOFF}.
 */
export const RUNNER_ERROR_STATUS = {
  /** Fatal: the request does not match this contract. */
  invalid_request: 400,
  /** Fatal: the runner logs the message, which says which side to update. */
  unsupported_protocol_version: 400,
  /** Fatal: the setup token is unknown, used or expired. */
  invalid_setup_token: 401,
  /** Fatal: the credential was revoked, renewed or its environment deleted. */
  invalid_credential: 401,
  /** The session was replaced or closed: the runner opens a new session. */
  session_ended: 409,
} as const;

export type RunnerErrorCode = keyof typeof RUNNER_ERROR_STATUS;

export const RUNNER_ERROR_CODES = Object.keys(
  RUNNER_ERROR_STATUS,
) as RunnerErrorCode[];

/**
 * Error body of every runner endpoint. Its shape never changes between
 * protocol versions, so a runner can always read why Core rejected it; `code`
 * stays a plain string so codes added later still parse.
 */
export const runnerErrorResponseSchema = z.object({
  code: z.string().min(1),
  message: z.string(),
  supportedProtocolVersions: z.array(z.number().int().positive()).optional(),
});

export type RunnerErrorResponse = z.infer<typeof runnerErrorResponseSchema>;

/**
 * Thrown by the functions that drive a transport when Core reports the session
 * as ended (`session_ended`, `invalid_credential`). The transport then closes
 * instead of retrying; every other error is retried with backoff.
 */
export class SessionEndedError extends Error {
  override readonly name = 'SessionEndedError';
}
