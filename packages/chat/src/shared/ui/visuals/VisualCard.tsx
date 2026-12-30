import { cn } from '@ayunis/ui/lib/cn';
import { TaskFrame } from './task-scope';
import type { VisualProps } from './visual-element';
import { SURFACE } from './visual-parts';

export function VisualCard({
  lang,
  pending,
  tasks,
  tasksDone,
  children,
}: VisualProps<'visual-card'>) {
  return (
    <TaskFrame
      lang={lang}
      tasks={tasks}
      tasksDone={tasksDone}
      className={cn(SURFACE, 'my-4 flex flex-col gap-3 p-4')}
      aria-busy={pending}
      data-testid="visual-card"
    >
      {children}
    </TaskFrame>
  );
}

export function VisualColumns({
  lang,
  pending,
  count,
  children,
}: VisualProps<'visual-columns'>) {
  return (
    <div lang={lang} className="@container my-4" aria-busy={pending}>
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

export function VisualColumn({
  tasks,
  tasksDone,
  children,
}: VisualProps<'visual-column'>) {
  return (
    <TaskFrame
      tasks={tasks}
      tasksDone={tasksDone}
      className={cn(SURFACE, 'flex flex-col gap-3 p-4')}
    >
      {children}
    </TaskFrame>
  );
}
