import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Progress } from '@ayunis/ui/components/progress';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import { useTaskScope } from './task-scope';
import type { VisualProps } from './visual-element';

export function VisualProgress({
  percent,
  children,
}: VisualProps<'visual-progress'>) {
  const labelId = useId();
  const progress = useProgress(percent);
  return (
    <div className="my-3 flex flex-col gap-1.5">
      <p
        id={labelId}
        className="m-0! flex items-baseline justify-between gap-3 text-xs font-medium"
      >
        <span className="min-w-0">{children}</span>{' '}
        {progress && (
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {progress.text}
          </span>
        )}
      </p>
      {progress && (
        <Progress
          {...NOT_CONTENT}
          value={progress.percent}
          getValueLabel={() => progress.text}
          aria-labelledby={labelId}
        />
      )}
    </div>
  );
}

/** The given share, or how much of the surrounding checklist is ticked. */
function useProgress(percent: number | undefined) {
  const { t, i18n } = useTranslation('chat');
  const scope = useTaskScope();
  if (percent !== undefined) {
    const format = new Intl.NumberFormat(i18n.language, { style: 'percent' });
    return { percent, text: format.format(percent / 100) };
  }
  if (!scope?.total) return undefined;
  const { done, total } = scope;
  return {
    percent: (done / total) * 100,
    text: t('chat.visuals.tasksDone', { done, total }),
  };
}
