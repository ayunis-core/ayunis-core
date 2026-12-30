import { Skeleton } from '@ayunis/ui/components/skeleton';
import { cn } from '@ayunis/ui/lib/cn';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import { SURFACE } from './visual-parts';

const BARS = ['w-2/5', 'ml-[20%] w-2/5', 'ml-[40%] w-3/5'];

/** Stands for a schedule or a flowchart that isn't complete yet. */
export function DrawingPlaceholder({
  shape,
}: Readonly<{ shape: 'schedule' | 'flowchart' }>) {
  return (
    <div
      {...NOT_CONTENT}
      aria-hidden="true"
      className={cn(SURFACE, 'my-4 flex flex-col p-4')}
      data-testid="visual-skeleton"
    >
      {shape === 'schedule' ? (
        <>
          <Skeleton className="mb-5 h-3 w-2/5" />
          {BARS.map((bar) => (
            <Skeleton key={bar} className={cn('my-1.5 h-7', bar)} />
          ))}
        </>
      ) : (
        <div className="flex flex-col items-center py-4">
          <Skeleton className="h-12 w-44" />
          <div className="h-6 w-px bg-border" />
          <Skeleton className="h-12 w-44" />
          <div className="h-6 w-px bg-border" />
          <Skeleton className="h-12 w-44" />
        </div>
      )}
    </div>
  );
}
