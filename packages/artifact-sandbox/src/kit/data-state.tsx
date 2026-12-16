import type { ReactNode } from 'react';
import { DatabaseX } from 'lucide-react';
import { cn } from '@ayunis/ui/lib/cn';
import type { DataResult, DataStatus } from '../data/store';

/** The app sets the inner document's language to its own. */
function unavailableLabel(): string {
  return document.documentElement.lang.startsWith('de')
    ? 'Daten nicht verfügbar'
    : 'Data unavailable';
}

function isResultList(
  data: DataResult | readonly DataResult[],
): data is readonly DataResult[] {
  return Array.isArray(data);
}

export function combinedStatus(results: readonly DataResult[]): DataStatus {
  if (results.some((r) => r.status === 'unavailable')) return 'unavailable';
  if (results.some((r) => r.status === 'loading')) return 'loading';
  return 'ready';
}

export function DataPlaceholder({
  status,
  className,
}: {
  readonly status: Exclude<DataStatus, 'ready'>;
  readonly className?: string;
}) {
  if (status === 'loading') {
    return (
      <div
        data-testid="jsx-data-loading"
        className={cn('min-h-8 animate-pulse rounded-md bg-muted', className)}
      />
    );
  }
  return (
    <div
      data-testid="jsx-data-unavailable"
      className={cn(
        'flex min-h-8 items-center justify-center gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground',
        className,
      )}
    >
      <DatabaseX className="size-4 shrink-0" />
      {unavailableLabel()}
    </div>
  );
}

export interface DataStateProps {
  /** One `useData` result, or several when the part needs all of them. */
  readonly data: DataResult | readonly DataResult[];
  readonly children?: ReactNode;
  /** Classes for the placeholder, e.g. the height of the chart it stands in for. */
  readonly className?: string;
}

/** Renders its children once the data is ready, a placeholder until then. */
export function DataState({ data, children, className }: DataStateProps) {
  const status = combinedStatus(isResultList(data) ? data : [data]);
  return status === 'ready' ? (
    <>{children}</>
  ) : (
    <DataPlaceholder status={status} className={className} />
  );
}
