import { useEffect, useState } from 'react';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { ErrorFallback } from './ErrorFallback';
import { reportError } from '@/shared/lib/appsignal';
import { isChunkLoadError } from '@/shared/lib/is-chunk-load-error';
import { attemptChunkReload } from '@/shared/lib/chunk-reload-guard';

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
    if (reloading) return;
    reportError(error instanceof Error ? error : new Error(String(error)), {
      componentStack: info?.componentStack,
    });
  }, [error, info, reloading]);

  if (reloading) return null;
  return <ErrorFallback onReset={() => window.location.reload()} />;
}
