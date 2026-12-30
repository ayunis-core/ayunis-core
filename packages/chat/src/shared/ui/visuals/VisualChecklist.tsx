import { useId } from 'react';
import { Checkbox } from '@ayunis/ui/components/checkbox';
import { cn } from '@ayunis/ui/lib/cn';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import type { VisualProps } from './visual-element';
import { CONTENT } from './visual-parts';

export function VisualChecklist({ children }: VisualProps<'visual-checklist'>) {
  return (
    <ul role="list" className="my-2 flex list-none flex-col gap-2 p-0!">
      {children}
    </ul>
  );
}

export function VisualCheckItem({
  checked,
  children,
}: VisualProps<'visual-check-item'>) {
  const labelId = useId();
  return (
    <li className="m-0! flex items-start gap-2.5 p-0! before:content-none!">
      {checked !== undefined && (
        <Checkbox
          {...NOT_CONTENT}
          checked={checked}
          disabled
          aria-labelledby={labelId}
          className="mt-0.5 disabled:cursor-default disabled:opacity-100"
        />
      )}
      <div id={labelId} className={cn(CONTENT, 'flex-1')}>
        {children}
      </div>
    </li>
  );
}
