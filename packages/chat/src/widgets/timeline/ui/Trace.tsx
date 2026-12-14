import type { ComponentProps, ReactNode } from 'react';
import type { StepStatus } from '#/widgets/timeline/model/types.ts';
import { ChevronRight } from 'lucide-react';
import { cn } from '@ayunis/ui/lib/cn';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@ayunis/ui/components/collapsible';

export function Trace({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div data-slot="trace" className="flex min-w-0 flex-col gap-1">
      {children}
    </div>
  );
}

export function TraceLine({
  icon,
  label,
  status,
  ...props
}: ComponentProps<'span'> & {
  icon: ReactNode;
  label: string;
  status: StepStatus;
}) {
  return (
    <span
      {...props}
      data-slot="trace-line"
      data-status={status}
      className={cn(
        'flex w-fit min-w-0 max-w-full items-center gap-2 py-1 text-sm text-muted-foreground transition-colors group-hover/trace:text-foreground',
        status === 'error' &&
          'text-destructive group-hover/trace:text-destructive',
      )}
    >
      <span
        data-slot="trace-icon"
        aria-hidden
        className="flex size-4 shrink-0 items-center justify-center"
      >
        {icon}
      </span>
      <span
        data-slot="trace-title"
        title={label}
        className={cn(
          'min-w-0 truncate',
          status === 'in_progress' && 'chat-progress-shimmer',
        )}
      >
        {label}
      </span>
    </span>
  );
}

export function TraceCollapsible({
  open,
  onOpenChange,
  line,
  hint,
  children,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  line: ReactNode;
  hint: ReactNode;
  children: ReactNode;
}>) {
  return (
    <Collapsible
      data-slot="trace-collapsible"
      open={open}
      onOpenChange={onOpenChange}
    >
      <CollapsibleTrigger
        type="button"
        className="group/trace flex w-fit max-w-full min-w-0 items-center gap-1 rounded-md text-left text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        {line}
        <ChevronRight className="size-3.5 shrink-0 motion-safe:transition-transform group-aria-expanded/trace:rotate-90" />
      </CollapsibleTrigger>
      {hint}
      <CollapsibleContent>
        <div className="my-1 ml-2 flex min-w-0 flex-col gap-2 border-l border-border pl-4 text-muted-foreground wrap-anywhere">
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
