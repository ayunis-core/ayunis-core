import type { ComponentProps } from 'react';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import { cn } from '@ayunis/ui/lib/cn';
import { CHART_SURFACE } from './visual-parts';

/** As tall as the chart that replaces it, so nothing below it moves. */
export function ChartPlaceholder({
  className,
  ...props
}: Readonly<ComponentProps<'div'>>) {
  return (
    <div {...props} className={cn(CHART_SURFACE, className)}>
      <div data-slot="title" className="flex h-8 items-center">
        <Skeleton className="h-3 w-2/5" />
      </div>
      <div data-slot="drawing">
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}
