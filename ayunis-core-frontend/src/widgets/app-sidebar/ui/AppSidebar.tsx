import type { ComponentProps, ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Sidebar } from '@ayunis/ui/components/sidebar';
import useKeyboardShortcut from '@/features/useKeyboardShortcut';
import { useAcademyAccessStatus } from '@/features/academy';
import { useMobileSidebarNavigationHandler } from '@/widgets/app-sidebar/hooks/useMobileSidebarNavigationHandler';
import type { NavigationSection } from '@/widgets/app-sidebar/lib/navigation-section';
import { ChatSectionNav } from './ChatSectionNav';
import { NewsSectionNav } from './NewsSectionNav';
import { NavigationRail } from './NavigationRail';
import { RecordingsSectionNav } from './RecordingsSectionNav';
import { RoutinesSectionNav } from './RoutinesSectionNav';

interface AppSidebarProps extends ComponentProps<typeof Sidebar> {
  /** The area of the page on screen, which decides the rail's highlight. */
  section: NavigationSection;
  /** A section's own sub-menu (e.g. settings), shown next to the rail. */
  subMenu?: ReactNode;
}

const SECTION_SUB_MENUS: Partial<Record<NavigationSection, ReactNode>> = {
  chat: <ChatSectionNav />,
  news: <NewsSectionNav />,
  routines: <RoutinesSectionNav />,
  recordings: <RecordingsSectionNav />,
};

/**
 * The rail with the main areas, and next to it the sub-menu of the active
 * area. Cmd+B collapses the sub-menu; the rail always stays. Areas without
 * sub-items keep the sub-menu empty.
 */
export function AppSidebar({
  section,
  subMenu,
  ...props
}: Readonly<AppSidebarProps>) {
  const navigate = useNavigate();
  const handleMobileNavigation = useMobileSidebarNavigationHandler();
  const { isGated: isAcademyGated } = useAcademyAccessStatus();
  useKeyboardShortcut(['j', 'Meta'], () => {
    // Mirrors the disabled "New chat" button in the rail — otherwise the
    // shortcut bypasses the gate entirely.
    if (isAcademyGated) return;
    void navigate({ to: '/chat' });
  });

  const content = subMenu ?? SECTION_SUB_MENUS[section];

  return (
    <Sidebar
      {...props}
      variant="inset"
      collapsible="icon"
      // Brings its own collapse toggle; see ContentAreaHeader.
      data-own-toggle=""
      data-testid="sidebar"
      onClickCapture={handleMobileNavigation}
    >
      <div className="flex h-full min-h-0">
        <NavigationRail section={section} hasSubMenu={content !== undefined} />
        <div
          className="min-w-0 flex-1 overflow-hidden border-l border-sidebar-border group-data-[collapsible=icon]:hidden"
          data-testid="sidebar-sub-menu"
        >
          {/* Already at its final width, so it is uncovered while the
              navigation widens instead of reflowing (the rail is 4rem, the
              desktop sidebar adds 1rem of padding, the mobile sheet none). */}
          <div className="flex h-full w-[calc(var(--sidebar-width)-5rem)] flex-col max-md:w-[calc(var(--sidebar-width)-4rem)]">
            {content}
          </div>
        </div>
      </div>
    </Sidebar>
  );
}
