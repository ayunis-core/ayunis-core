import {
  configureApiTransport,
  createApiTransport,
  isApiError,
  type ApiTransport,
} from '@/shared/api/transport';
import config from '@/shared/config';

// The proxy answers 502-504 while the single app container restarts during a
// deploy (AYC-1186). Only reads are retried: a failed write may already have
// reached the backend.
const DEPLOY_GAP_STATUSES = new Set([502, 503, 504]);
const RETRYABLE_METHODS = new Set(['GET', 'HEAD']);
// ponytail: ~31s outlasts the ~18s app restart measured on staging; raise if that gap grows
const DEPLOY_GAP_RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 8000, 8000];

let deployGapRetriesInFlight = 0;
const deployGapListeners = new Set<() => void>();

function setDeployGapRetriesInFlight(count: number) {
  deployGapRetriesInFlight = count;
  deployGapListeners.forEach((listener) => listener());
}

export function isRetryingThroughDeployGap() {
  return deployGapRetriesInFlight > 0;
}

export function subscribeToDeployGap(listener: () => void) {
  deployGapListeners.add(listener);
  return () => {
    deployGapListeners.delete(listener);
  };
}

function isDeployGap(error: unknown): boolean {
  return isApiError(error) && DEPLOY_GAP_STATUSES.has(error.status);
}

function isRead(init: RequestInit | undefined): boolean {
  return RETRYABLE_METHODS.has((init?.method ?? 'GET').toUpperCase());
}

async function retryThroughDeployGap<T>(
  send: () => Promise<T>,
  signal: AbortSignal | null | undefined,
  firstError: Error,
): Promise<T> {
  let lastError = firstError;
  for (const delay of DEPLOY_GAP_RETRY_DELAYS_MS) {
    await new Promise((resolve) => setTimeout(resolve, delay));
    if (signal?.aborted) break;
    try {
      return await send();
    } catch (error) {
      if (!isApiError(error) || !isDeployGap(error)) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

function withDeployGapRetry(transport: ApiTransport): ApiTransport {
  return {
    ...transport,
    request: async <T>(path: string, init?: RequestInit) => {
      const send = () => transport.request<T>(path, init);
      try {
        return await send();
      } catch (error) {
        if (!isApiError(error) || !isDeployGap(error) || !isRead(init))
          throw error;
        setDeployGapRetriesInFlight(deployGapRetriesInFlight + 1);
        try {
          return await retryThroughDeployGap(send, init?.signal, error);
        } finally {
          setDeployGapRetriesInFlight(deployGapRetriesInFlight - 1);
        }
      }
    },
  };
}

// Gateway errors have already been retried by the client, so query-level
// retries would only multiply the wait.
export function shouldRetryQuery(failureCount: number, error: unknown) {
  const status = (error as { status?: number }).status;
  if (status && status >= 400 && status < 500) {
    return false;
  }
  if (status && DEPLOY_GAP_STATUSES.has(status)) {
    return false;
  }
  return failureCount < 3;
}

export function configureAppApi(
  transport: ApiTransport = createApiTransport({
    baseUrl: config.api.baseUrl,
    credentials: 'include',
  }),
): void {
  configureApiTransport(withDeployGapRetry(transport));
}
