import { createContext, useContext, type ComponentProps } from 'react';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import { cn } from '@ayunis/ui/lib/cn';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import { ChartPlaceholder } from './ChartPlaceholder';
import { DrawingPlaceholder } from './DrawingPlaceholder';
import { TaskFrame } from './task-scope';
import type { VisualProps } from './visual-element';
import {
  CONTENT,
  HYPHENATED,
  IconTile,
  SURFACE,
  TITLE_HYPHENATED,
} from './visual-parts';

type Layout = VisualProps<'visual-items'>['layout'];

const LayoutContext = createContext<Layout>('rows');

export function VisualList({
  lang,
  pending,
  tasks,
  tasksDone,
  children,
}: VisualProps<'visual-list'>) {
  return (
    <TaskFrame
      lang={lang}
      tasks={tasks}
      tasksDone={tasksDone}
      className="@container my-4 flex flex-col gap-2"
      aria-busy={pending}
      data-testid="visual-list"
    >
      {children}
    </TaskFrame>
  );
}

export function VisualItems({
  layout,
  ordered,
  children,
}: VisualProps<'visual-items'>) {
  const List = ordered ? 'ol' : 'ul';
  return (
    <LayoutContext.Provider value={layout}>
      <List
        // Safari drops the list semantics of a list without markers.
        role="list"
        className={cn(
          'm-0! list-none p-0!',
          layout === 'cards'
            ? 'grid gap-3 @md:grid-cols-2'
            : // One column of markers for all rows, as wide as the widest.
              cn(
                SURFACE,
                'grid grid-cols-[fit-content(38%)_minmax(0,1fr)] divide-y',
              ),
        )}
      >
        {children}
      </List>
    </LayoutContext.Provider>
  );
}

export function VisualItem({
  icon,
  tone,
  number,
  children,
}: VisualProps<'visual-item'>) {
  return (
    <ListRow>
      {icon && <IconTile icon={icon} tone={tone} />}
      {!icon && number !== undefined && (
        <span
          {...NOT_CONTENT}
          aria-hidden="true"
          className="flex h-6 min-w-6 items-center justify-center justify-self-start self-start rounded-full bg-accent px-1.5 text-xs font-semibold text-primary-soft-foreground tabular-nums"
        >
          {number}
        </span>
      )}
      {children}
    </ListRow>
  );
}

function ListRow({ className, ...props }: Readonly<ComponentProps<'li'>>) {
  const layout = useContext(LayoutContext);
  return (
    <li
      {...props}
      className={cn(
        'm-0! p-4! before:content-none!',
        layout === 'cards'
          ? cn(SURFACE, 'flex flex-col items-start gap-3')
          : 'col-span-2 grid grid-cols-subgrid items-start gap-x-3 *:only:col-span-2',
        className,
      )}
    />
  );
}

export function VisualItemLabel({
  children,
}: VisualProps<'visual-item-label'>) {
  return (
    <p
      className={cn(
        HYPHENATED,
        'm-0! w-fit max-w-full rounded-md bg-accent px-2 py-0.5 text-xs font-medium leading-5 text-primary-soft-foreground',
      )}
    >
      {children}
    </p>
  );
}

export function VisualItemContent({
  children,
}: VisualProps<'visual-item-content'>) {
  const layout = useContext(LayoutContext);
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-1',
        layout === 'rows' && 'self-center',
      )}
    >
      {children}
    </div>
  );
}

export function VisualItemTitle({
  children,
}: VisualProps<'visual-item-title'>) {
  return (
    <p className={cn(TITLE_HYPHENATED, 'm-0! leading-snug font-semibold')}>
      <strong>{children}</strong>
    </p>
  );
}

export function VisualItemText({ children }: VisualProps<'visual-item-text'>) {
  return (
    <div className={cn(CONTENT, 'leading-normal text-muted-foreground')}>
      {children}
    </div>
  );
}

export function VisualSkeleton({ shape }: VisualProps<'visual-skeleton'>) {
  const placeholder = {
    ...NOT_CONTENT,
    'aria-hidden': true,
    'data-testid': 'visual-skeleton',
  };
  if (shape === 'chart') {
    return <ChartPlaceholder {...placeholder} className="my-4" />;
  }
  if (shape === 'schedule' || shape === 'flowchart') {
    return <DrawingPlaceholder shape={shape} />;
  }
  return shape === 'item' ? (
    <ListRow {...placeholder}>
      <Skeleton className="size-6 rounded-full" />
      <SkeletonLines />
    </ListRow>
  ) : (
    <div {...placeholder}>
      <SkeletonLines />
    </div>
  );
}

function SkeletonLines() {
  return (
    <div className="flex w-full flex-col gap-2 py-1">
      <Skeleton className="h-3 w-2/5" />
      <Skeleton className="h-3 w-4/5" />
    </div>
  );
}
