import { cn } from '@ayunis/ui/lib/cn';
import type { VisualProps } from './visual-element';
import { SURFACE } from './visual-parts';

export function VisualCard({ pending, children }: VisualProps<'visual-card'>) {
  return (
    <div
      className={cn(SURFACE, 'my-4 flex flex-col gap-3 p-4')}
      aria-busy={pending}
      data-testid="visual-card"
    >
      {children}
    </div>
  );
}

export function VisualColumns({
  pending,
  count,
  children,
}: VisualProps<'visual-columns'>) {
  return (
    <div className="@container my-4" aria-busy={pending}>
      <div
        className={cn(
          'grid gap-3 @md:grid-cols-2',
          count === 3 && '@xl:grid-cols-3',
        )}
        data-testid="visual-columns"
      >
        {children}
      </div>
    </div>
  );
}

export function VisualColumn({ children }: VisualProps<'visual-column'>) {
  return (
    <div className={cn(SURFACE, 'flex flex-col gap-3 p-4')}>{children}</div>
  );
}
