import type { ComponentType, ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@ayunis/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';

/** An icon in the navigation rail with its name as tooltip. */
export function RailTooltip({
  label,
  badge,
  children,
}: Readonly<{ label: string; badge?: ReactNode; children: ReactNode }>) {
  return (
    <span className="relative flex">
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
      {badge}
    </span>
  );
}

/** An unread count on a rail icon, or a dot without `children`. */
export function RailBadge({
  label,
  testId,
  children,
}: Readonly<{ label?: string; testId?: string; children?: ReactNode }>) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      data-testid={testId}
      className={
        children
          ? 'pointer-events-none absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] leading-none font-semibold text-brand-foreground ring-2 ring-sidebar'
          : 'pointer-events-none absolute top-1.5 right-1.5 size-2 rounded-full bg-brand ring-2 ring-sidebar'
      }
    >
      {children}
    </span>
  );
}

type RailTarget = { to: string; href?: never } | { href: string; to?: never };

/**
 * An area of the navigation rail: a page inside Core (`to`) or an external
 * site in a new tab (`href`). Marked as the current page while active.
 */
export function RailLink({
  label,
  icon: Icon,
  isActive = false,
  variant = 'ghost',
  disabled = false,
  badge,
  onClick,
  testId,
  ...target
}: Readonly<
  RailTarget & {
    label: string;
    icon: ComponentType;
    isActive?: boolean;
    variant?: 'ghost' | 'fab';
    disabled?: boolean;
    badge?: ReactNode;
    onClick?: () => void;
    testId?: string;
  }
>) {
  const linkProps = {
    'aria-label': label,
    'aria-current': isActive ? ('page' as const) : undefined,
    'aria-disabled': disabled || undefined,
    'data-testid': testId,
    onClick,
    children: <Icon />,
  };

  return (
    <RailTooltip label={label} badge={badge}>
      <Button asChild variant={variant} size="icon">
        {target.href ? (
          <a
            {...linkProps}
            href={target.href}
            target="_blank"
            rel="noopener noreferrer"
          />
        ) : (
          <Link {...linkProps} to={target.to} />
        )}
      </Button>
    </RailTooltip>
  );
}
