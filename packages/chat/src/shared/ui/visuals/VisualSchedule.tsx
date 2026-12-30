import { Children } from 'react';
import { cn } from '@ayunis/ui/lib/cn';
import type { VisualProps } from './visual-element';
import { HYPHENATED, SURFACE } from './visual-parts';

/** The column with the names stays in place while the periods scroll. */
const NAME = 'sticky left-0 bg-surface pl-4! pr-2! text-left align-middle!';
const LINE = 'border-l border-border';

const ACCENTS: Readonly<
  Record<VisualProps<'visual-schedule-bar'>['accent'], string>
> = {
  strong: cn(
    'bg-action-primary text-action-foreground',
    // Bold text, links, names and citations have colours for a light ground.
    '[&_*]:text-inherit! [&_[data-message-text]]:bg-white/20!',
  ),
  soft: 'bg-primary-soft text-foreground',
};

export function VisualSchedule({
  lang,
  children,
}: VisualProps<'visual-schedule'>) {
  return (
    <div
      lang={lang}
      className={cn(SURFACE, 'my-4 flex flex-col gap-3 p-4')}
      data-testid="visual-schedule"
    >
      {children}
    </div>
  );
}

export function VisualScheduleTable({
  periods,
  letters,
  children,
}: VisualProps<'visual-schedule-table'>) {
  const [head, ...rows] = Children.toArray(children);
  // A letter of a bar takes under half a rem, its padding the rest.
  const periodWidth = Math.max(1.75 + letters * 0.45, 4);
  return (
    <div className="@container -mx-4 overflow-x-auto pr-4">
      <table
        className={cn(HYPHENATED, 'm-0! w-full table-fixed! border-collapse')}
        style={{ minWidth: `${11 + periods * periodWidth}rem` }}
      >
        <colgroup>
          <col className="w-38 @lg:w-44" />
          <col span={periods} />
        </colgroup>
        <thead className="border-0!">{head}</thead>
        <tbody>{rows}</tbody>
      </table>
    </div>
  );
}

export function VisualSchedulePeriods({
  children,
}: VisualProps<'visual-schedule-periods'>) {
  return <tr>{children}</tr>;
}

export function VisualSchedulePeriod({
  children,
}: VisualProps<'visual-schedule-period'>) {
  return (
    <th
      scope="col"
      className={cn(
        LINE,
        'px-2! pt-0! pb-2! text-xs font-medium! text-muted-foreground!',
        'first:sticky first:left-0 first:border-l-0 first:bg-surface first:pl-4!',
      )}
    >
      {children}
    </th>
  );
}

export function VisualScheduleGroup({
  periods,
  children,
}: VisualProps<'visual-schedule-group'>) {
  return (
    <tr className="border-0!">
      <th
        scope="row"
        className={cn(NAME, 'pt-3! pb-1! text-xs leading-snug font-semibold')}
      >
        {children}
      </th>
      {Array.from({ length: periods }, (_, period) => (
        <VisualScheduleGap key={period} />
      ))}
    </tr>
  );
}

export function VisualScheduleTrack({
  children,
}: VisualProps<'visual-schedule-track'>) {
  return <tr className="border-0!">{children}</tr>;
}

export function VisualScheduleName({
  children,
}: VisualProps<'visual-schedule-name'>) {
  return (
    <th scope="row" className={cn(NAME, 'py-1! leading-snug font-normal')}>
      {children}
    </th>
  );
}

export function VisualScheduleBar({
  periods,
  accent,
  children,
}: VisualProps<'visual-schedule-bar'>) {
  return (
    <td colSpan={periods} className={cn(LINE, 'p-1! align-middle!')}>
      <div
        className={cn(
          // As text, a row with its bars is one line.
          'inline-block min-h-7 w-full rounded-md align-middle px-2 py-1.5 text-xs leading-4 font-medium',
          ACCENTS[accent],
        )}
      >
        {children}
      </div>
    </td>
  );
}

/** In words for whoever doesn't see how long the bar is. */
export function VisualScheduleSpan({
  children,
}: VisualProps<'visual-schedule-span'>) {
  return (
    // `sr-only` would put it on a line of its own in copied text.
    <span className="-mr-px inline-block size-px overflow-hidden align-top whitespace-pre opacity-0">
      {children}
    </span>
  );
}

export function VisualScheduleGap() {
  return <td className={cn(LINE, 'p-1!')} />;
}
