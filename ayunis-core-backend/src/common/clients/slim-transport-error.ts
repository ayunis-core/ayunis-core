import { isAxiosError } from 'axios';

/**
 * An AxiosError carries the request config — including `data`, the raw
 * pre-anonymization user text — so it must never escape a client that sends
 * personal data: any downstream log or error-metadata sink would persist the
 * very PII the request exists to remove. Rebuild a slim error that keeps only
 * what the transport classifier and the provider taxonomy read: message, code,
 * upstream status, and the low-level cause chain (errno codes, never request
 * bodies). Replacing failures with a bare `new Error(message)` instead would
 * make every outage unclassifiable (AYC-654).
 */
export function toSlimTransportError(error: unknown): Error {
  if (!isAxiosError(error)) {
    return error instanceof Error ? error : new Error(String(error));
  }
  const slim = new Error(error.message, { cause: error.cause }) as Error & {
    code?: string;
    status?: number;
  };
  slim.code = error.code;
  slim.status = error.response?.status;
  return slim;
}
