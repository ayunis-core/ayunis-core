import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Progress } from '@ayunis/ui/components/progress';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import type { VisualProps } from './visual-element';

export function VisualProgress({
  percent,
  children,
}: VisualProps<'visual-progress'>) {
  const { i18n } = useTranslation();
  const labelId = useId();
  return (
    <div className="my-3 flex flex-col gap-1.5">
      <p
        id={labelId}
        className="m-0! flex items-baseline justify-between gap-3 text-xs font-medium"
      >
        <span className="min-w-0">{children}</span>{' '}
        {percent !== undefined && (
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {new Intl.NumberFormat(i18n.language, { style: 'percent' }).format(
              percent / 100,
            )}
          </span>
        )}
      </p>
      {percent !== undefined && (
        <Progress {...NOT_CONTENT} value={percent} aria-labelledby={labelId} />
      )}
    </div>
  );
}
