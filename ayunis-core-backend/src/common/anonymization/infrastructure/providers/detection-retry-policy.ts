import {
  classifyTransportError,
  isRetryableProviderTimeoutFailure,
  SETUP_RETRY_BACKOFF_MS,
} from 'src/common/errors/provider-transport-error.classifier';

const MAX_TIMEOUT_ATTEMPTS = 2;

// A deploy replaces the anonymize container: requests in flight are reset and
// nothing listens on its port until the new container is up. On production
// that gap measured 13-18 s (AYC-1702), so the window leaves about twice that
// before a message is blocked. Detection is a pure read, so repeating a
// request the old container may already have started is safe.
const CONNECTION_RETRY_WINDOW_MS = 30_000;
const CONNECTION_RETRY_BACKOFF_MS = 2_000;
const RESTART_CONNECTION_CODES = new Set(['ECONNREFUSED', 'ECONNRESET']);

/** Returns how long to wait before the next attempt, or undefined to give up. */
export type DetectionRetryPolicy = (error: unknown) => number | undefined;

export function createDetectionRetryPolicy(): DetectionRetryPolicy {
  let timeoutAttempts = 0;
  let connectionRetryDeadline: number | undefined;

  return (error) => {
    if (isRetryableProviderTimeoutFailure(error)) {
      timeoutAttempts += 1;
      return timeoutAttempts < MAX_TIMEOUT_ATTEMPTS
        ? SETUP_RETRY_BACKOFF_MS
        : undefined;
    }
    const code = classifyTransportError(error)?.code;
    if (code === undefined || !RESTART_CONNECTION_CODES.has(code)) {
      return undefined;
    }
    const now = performance.now();
    connectionRetryDeadline ??= now + CONNECTION_RETRY_WINDOW_MS;
    return now + CONNECTION_RETRY_BACKOFF_MS <= connectionRetryDeadline
      ? CONNECTION_RETRY_BACKOFF_MS
      : undefined;
  };
}
