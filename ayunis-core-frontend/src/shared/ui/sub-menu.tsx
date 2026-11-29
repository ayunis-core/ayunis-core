import type { ReactNode } from 'react';
import {
  SidebarContent,
  SidebarGroupLabel,
  SidebarHeader,
} from '@ayunis/ui/components/sidebar';

/**
 * The frame of every area's sub-menu next to the navigation rail: the area's
 * title and the scrolling content.
 */
export function SubMenu({
  title,
  testId,
  children,
}: Readonly<{
  title: string;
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
        </SidebarGroupLabel>
      </SidebarHeader>
      <SidebarContent>{children}</SidebarContent>
    </nav>
  );
}
