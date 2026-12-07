import { setNamespace } from '@appsignal/nodejs';
import { context } from '@opentelemetry/api';
import { getRPCMetadata } from '@opentelemetry/core';

/**
 * A chat response stays open for the whole model run, so its duration
 * measures how long the run took, not how responsive the API is. Reporting
 * those requests under their own AppSignal namespace keeps them out of the
 * `web` p95 trigger. Errors need a matching streaming trigger (AYC-1123).
 */
export const STREAMING_NAMESPACE = 'streaming';

/**
 * Labels the HTTP server span rather than the active span. The active span is
 * express's request-handler span, which ends only on the response's `finish`
 * event; a client that disconnects mid-stream never triggers it, so the label
 * was never exported and the request stayed in `web` (AYC-2349).
 */
export function markStreamingTransaction(): void {
  setNamespace(STREAMING_NAMESPACE, getRPCMetadata(context.active())?.span);
}
