import type { ComponentType, ReactNode } from 'react';
import { Link, useMatchRoute, type LinkProps } from '@tanstack/react-router';
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@ayunis/ui/components/sidebar';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from '@ayunis/ui/components/empty';

/**
 * The frame of every area's sub-menu next to the navigation rail: the area's
 * title with an optional action beside it, optional controls under it, the
 * scrolling list and an optional footer that stays in place.
 */
export function SubMenu({
  title,
  action,
  controls,
  footer,
  testId,
  children,
}: Readonly<{
  title: string;
  action?: ReactNode;
  controls?: ReactNode;
  footer?: ReactNode;
  testId?: string;
  children: ReactNode;
}>) {
  return (
    <nav
      aria-label={title}
      className="flex min-h-0 flex-1 flex-col"
      data-testid={testId}
    >
      <SidebarHeader>
        <SidebarGroupLabel className="justify-between">
          <h2 className="truncate">{title}</h2>
          {action}
        </SidebarGroupLabel>
        {controls}
      </SidebarHeader>
      <SidebarContent>{children}</SidebarContent>
      {footer && <SidebarFooter>{footer}</SidebarFooter>}
    </nav>
  );
}

/**
 * One entry of a sub-menu list: a title, a line under it and, while unread,
 * a dot. Marked active while its page is open.
 */
export function SubMenuLink({
  link,
  title,
  description,
  icon,
  unreadLabel,
  action,
  testId,
  ...itemProps
}: Readonly<{
  link: LinkProps;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  /** Shows the unread dot, labelled for screen readers. */
  unreadLabel?: string;
  /** A `SidebarMenuAction` next to the entry. */
  action?: ReactNode;
  testId: string;
  [dataAttribute: `data-${string}`]: unknown;
}>) {
  const matchRoute = useMatchRoute();

  return (
    <SidebarMenuItem data-testid={testId} {...itemProps}>
      <SidebarMenuButton
        asChild
        size="lg"
        isActive={Boolean(matchRoute({ to: link.to, params: link.params }))}
      >
        <Link {...link}>
          {icon}
          <span className="grid min-w-0 flex-1 leading-tight">
            <span
              className="truncate font-medium"
              data-testid={`${testId}-title`}
            >
              {title}
            </span>
            {description && (
              <span className="truncate text-xs text-muted-foreground">
                {description}
              </span>
            )}
          </span>
          {unreadLabel && (
            <span
              className="size-2 shrink-0 rounded-full bg-brand"
              role="img"
              aria-label={unreadLabel}
              data-testid={`${testId}-unread`}
            />
          )}
        </Link>
      </SidebarMenuButton>
      {action}
    </SidebarMenuItem>
  );
}

/** The content area of a list area while no entry of its sub-menu is open. */
export function NoSelectionHint({
  icon: Icon,
  text,
  testId,
}: Readonly<{ icon: ComponentType; text: string; testId?: string }>) {
  return (
    <Empty data-testid={testId}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyDescription>{text}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
