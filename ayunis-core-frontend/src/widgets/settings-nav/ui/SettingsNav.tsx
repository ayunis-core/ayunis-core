import type { ComponentProps, ReactElement } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@ayunis/ui/components/sidebar';

export interface SettingsNavItem {
  to: string;
  icon: ReactElement;
  label: string;
  external?: boolean;
  testId?: string;
}

export interface SettingsNavGroup {
  /** Translation key for the group label, resolved within `translationNamespace`. */
  labelKey: string;
  items: SettingsNavItem[];
}

interface SettingsNavProps {
  /** Heading of the area, e.g. "Konto-Einstellungen". */
  title: string;
  translationNamespace: string;
  /** Flat list without group headings. */
  menuItems?: SettingsNavItem[];
  /** Grouped items, each under its own label. Takes precedence over `menuItems`. */
  groups?: SettingsNavGroup[];
}

// Rendered through SidebarMenuButton's asChild, so it passes the menu
// button's classes and data attributes on to the anchor.
function SettingsNavLink({
  item,
  ...props
}: Readonly<{ item: SettingsNavItem } & ComponentProps<'a'>>) {
  if (item.external) {
    return (
      <a
        {...props}
        href={item.to}
        target="_blank"
        rel="noopener noreferrer"
        data-testid={item.testId}
      >
        {item.icon}
        <span>{item.label}</span>
      </a>
    );
  }
  return (
    <Link {...props} to={item.to} data-testid={item.testId}>
      {item.icon}
      <span>{item.label}</span>
    </Link>
  );
}

/**
 * The sub-menu of a settings area, shown next to the rail: the area's title
 * and its sections, grouped when there is more than one group.
 */
export function SettingsNav({
  title,
  translationNamespace,
  menuItems,
  groups,
}: Readonly<SettingsNavProps>) {
  const { t } = useTranslation(translationNamespace);
  const { pathname } = useLocation();
  const resolvedGroups: SettingsNavGroup[] = groups ?? [
    { labelKey: '', items: menuItems ?? [] },
  ];
  const showGroupLabels = resolvedGroups.length > 1;

  return (
    <nav
      aria-label={title}
      data-testid="settings-sidebar"
      className="flex min-h-0 flex-1 flex-col"
    >
      <SidebarHeader>
        <h2 className="px-2 pt-2 text-xs font-medium text-sidebar-foreground/70">
          {title}
        </h2>
      </SidebarHeader>
      <SidebarContent>
        {resolvedGroups.map((group) => (
          <SidebarGroup key={group.labelKey || 'items'}>
            {showGroupLabels && (
              <SidebarGroupLabel>{t(group.labelKey)}</SidebarGroupLabel>
            )}
            <SidebarMenu>
              {group.items.map((item) => (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton
                    asChild
                    isActive={!item.external && pathname.startsWith(item.to)}
                  >
                    <SettingsNavLink item={item} />
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </nav>
  );
}
