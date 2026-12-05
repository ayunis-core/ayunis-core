import React, { useState } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { SidebarProvider, SidebarInset } from '@ayunis/ui/components/sidebar';
import { cn } from '@ayunis/ui/lib/cn';
import AppSidebar from '@/widgets/app-sidebar';
import AppAlertBanner from '@/widgets/app-alert-banner';
import {
  CertificateExpiryBanner,
  CertificateExpiryDialog,
} from '@/widgets/certificate-expiry';
import {
  getNavigationSection,
  hasSubMenu,
  navigationWidth,
  type NavigationSection,
} from '@/widgets/app-sidebar/lib/navigation-section';

interface AppLayoutProps {
  children: React.ReactNode;
  /**
   * A section's own navigation (e.g. settings). It replaces the chat
   * sub-menu next to the rail.
   */
  secondaryNav?: React.ReactNode;
  /** Content fills the content card edge to edge, e.g. an embedded website. */
  fullBleed?: boolean;
}

export default function AppLayout({
  children,
  secondaryNav,
  fullBleed = false,
}: Readonly<AppLayoutProps>) {
  const { location } = useRouterState();
  // The page on screen, not a navigation still loading: switching the
  // sub-menu early would mount and unmount its queries under the old page
  // and cancel requests the next route's loader is waiting for.
  const shownPathname = useRouterState({
    select: (state) => (state.resolvedLocation ?? state.location).pathname,
  });
  const section = getNavigationSection(shownPathname);
  // An area with sub-items always opens with its sub-menu expanded:
  // collapsing it lasts only while the user stays in that area.
  const [collapsedIn, setCollapsedIn] = useState<NavigationSection | null>(
    null,
  );
  const showsSubMenu = secondaryNav !== undefined || hasSubMenu(section);
  const open = showsSubMenu && collapsedIn !== section;

  return (
    <SidebarProvider
      pathname={location.pathname}
      open={open}
      onOpenChange={(next) => setCollapsedIn(next ? null : section)}
      // Rail and sub-menu side by side.
      style={
        {
          '--sidebar-width': navigationWidth(section),
        } as React.CSSProperties
      }
    >
      <AppSidebar section={section} subMenu={secondaryNav} />
      <SidebarInset className="md:peer-data-[variant=inset]:[box-shadow:var(--shadow-sidebar-inset)]">
        <div className="flex flex-1 flex-col min-h-0">
          <AppAlertBanner />
          <CertificateExpiryBanner />
          <div
            className={cn(
              'relative flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden md:rounded-xl md:overflow-hidden',
              !fullBleed && 'p-2 pt-0 sm:p-4 sm:pt-0',
            )}
          >
            {children}
          </div>
          <CertificateExpiryDialog />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
