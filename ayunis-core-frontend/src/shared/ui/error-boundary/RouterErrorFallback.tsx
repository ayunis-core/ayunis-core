import { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { ErrorFallback } from './ErrorFallback';
import { reportError } from '@/shared/lib/appsignal';
import { isChunkLoadError } from '@/shared/lib/is-chunk-load-error';
import { attemptChunkReload } from '@/shared/lib/chunk-reload-guard';

// Session expired or permission missing. The JWT guard answers 401 without an
// error code, so these two cannot be told apart from a broken guard here.
const unreportedStatuses = new Set([401, 403]);

// A 404 only counts as "the resource is gone" when the backend names a domain
// error; a route that does not exist answers 404 with an empty body.
function hasDomainErrorCode(data: unknown): boolean {
  if (!data || typeof data !== 'object' || !('code' in data)) return false;
  return typeof data.code === 'string' && data.code.length > 0;
}

function isExpectedResponse(error: unknown): boolean {
  if (!isAxiosError<unknown>(error) || !error.response) return false;
  const { status, data } = error.response;
  return (
    unreportedStatuses.has(status) ||
    (status === 404 && hasDomainErrorCode(data))
  );
}

// The router catches route errors before they reach the App-level
// ErrorBoundary, so this fallback has to report them itself.
export function RouterErrorFallback({
  error,
  info,
}: Readonly<ErrorComponentProps>) {
  const [reloading] = useState(
    () => isChunkLoadError(error) && attemptChunkReload(),
  );

  useEffect(() => {
    if (reloading || isExpectedResponse(error)) return;
    reportError(error instanceof Error ? error : new Error(String(error)), {
      componentStack: info?.componentStack,
    });
  }, [error, info, reloading]);

  if (reloading) return null;
  return <ErrorFallback onReset={() => window.location.reload()} />;
}
