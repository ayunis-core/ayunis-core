import { useState } from 'react';
import { Checkbox } from '@ayunis/ui/components/checkbox';
import { cn } from '@ayunis/ui/lib/cn';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import { CHECK_TEXT_ATTRIBUTE } from './checklist-state';
import { useTaskScope } from './task-scope';
import type { VisualProps } from './visual-element';
import { CONTENT } from './visual-parts';

export function VisualChecklist({ children }: VisualProps<'visual-checklist'>) {
  return (
    <ul role="list" className="my-1 flex list-none flex-col p-0!">
      {children}
    </ul>
  );
}

export function VisualCheckItem({
  children,
}: VisualProps<'visual-check-item'>) {
  return (
    <li
      className={cn(
        CONTENT,
        // What follows the box's label lines up with it.
        'm-0! p-0! before:content-none! [&>label~*]:ml-6.5',
      )}
    >
      {children}
    </li>
  );
}

export function VisualCheck({
  checked,
  children,
}: VisualProps<'visual-check'>) {
  const [ticked, setTicked] = useState(checked);
  const scope = useTaskScope();
  const handleChange = (next: boolean) => {
    setTicked(next);
    scope?.onTicked(next);
  };
  return (
    <label className="group flex cursor-pointer items-start gap-2.5 py-1">
      <Checkbox
        {...NOT_CONTENT}
        checked={ticked}
        onCheckedChange={(next) => handleChange(next === true)}
        className="mt-0.5 cursor-pointer border-muted-foreground/50 group-hover:border-ring"
      />
      <span
        {...{ [CHECK_TEXT_ATTRIBUTE]: ticked ? 'ticked' : 'open' }}
        // Names and citations in the text don't make its line taller.
        className="min-w-0 flex-1 [&_button]:-my-0.5"
      >
        {children}
      </span>
    </label>
  );
}
