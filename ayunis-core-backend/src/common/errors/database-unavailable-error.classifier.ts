const POSTGRES_CONNECTIVITY_CODES = new Set([
  '08000',
  '08001',
  '08003',
  '08004',
  '08006',
  '08007',
  '57P01',
  '57P02',
  '57P03',
]);

// Only opted-in boundaries with small indexed queries classify this, where a
// timeout means a starved database, not a slow query.
const STATEMENT_TIMEOUT_CODE = '57014';

const CONNECTION_UNAVAILABLE_CODES = new Set([
  'EAI_AGAIN',
  'ECONNABORTED',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
  'EPIPE',
  'ETIMEDOUT',
]);

// pg-pool raises these without a code; match its exact messages only, so a
// generic "database unavailable" message is still not treated as an outage.
const POOL_TIMEOUT_MESSAGES = new Set([
  'timeout exceeded when trying to connect',
  'Connection terminated due to connection timeout',
]);

export function isDatabaseUnavailableError(error: unknown): boolean {
  return hasUnavailableSignal(
    error,
    (code) =>
      POSTGRES_CONNECTIVITY_CODES.has(code) ||
      code === STATEMENT_TIMEOUT_CODE ||
      CONNECTION_UNAVAILABLE_CODES.has(code),
  );
}

// Signals only Postgres or pg-pool can raise, so this is safe where the
// origin of the failure is unknown. Socket codes are left out: there they may
// come from any other network service.
export function isPostgresConnectivityError(error: unknown): boolean {
  return hasUnavailableSignal(error, (code) =>
    POSTGRES_CONNECTIVITY_CODES.has(code),
  );
}

function hasUnavailableSignal(
  error: unknown,
  isUnavailableCode: (code: string) => boolean,
): boolean {
  const queue = [error];
  const visited = new Set<object>();

  while (queue.length > 0) {
    const current = queue.shift();
    if (!isRecord(current) || visited.has(current)) continue;
    visited.add(current);

    if (typeof current.code === 'string' && isUnavailableCode(current.code)) {
      return true;
    }
    if (
      current instanceof Error &&
      POOL_TIMEOUT_MESSAGES.has(current.message)
    ) {
      return true;
    }
    queue.push(
      current.cause,
      current.driverError,
      current.error,
      current.metadata,
    );
    if (Array.isArray(current.errors)) {
      for (const nestedError of current.errors as unknown[]) {
        queue.push(nestedError);
      }
    }
  }

  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
