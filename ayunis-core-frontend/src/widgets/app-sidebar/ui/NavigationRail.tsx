import {
  CalendarClock,
  Gift,
  GraduationCap,
  Inbox,
  NotebookPen,
  Plus,
  Store,
} from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useSidebar } from '@ayunis/ui/components/sidebar';
import { formatUnreadCount } from '@ayunis/chat/notifications';
import { useIsFeatureEnabled } from '@/features/feature-toggles';
import { useUnreadNotificationCount } from '@/features/notifications';
import { useSkillMarketplaceUrl } from '@/features/marketplace';
import { useAuthorization } from '@/features/permissions';
import {
  useIsAcademyAddonActive,
  useAcademyAccessStatus,
  ACADEMY_LANDING_PAGE_URL,
} from '@/features/academy';
import {
  requestAdventIntro,
  useAdventCalendar,
} from '@/features/advent-calendar';
import brandFullLight from '@/shared/assets/brand/brand-full-light.svg';
import brandFullDark from '@/shared/assets/brand/brand-full-dark.svg';
import type { NavigationSection } from '@/widgets/app-sidebar/lib/navigation-section';
import { RailBadge, RailLink } from './RailLink';
import { ReleaseNotesButton } from './ReleaseNotesButton';
import { SidebarToggleButton } from './SidebarToggleButton';
import { SidebarUserMenu } from './SidebarUserMenu';
import './advent-calendar-sidebar-item.css';

function RailDivider() {
  return <div className="my-1 h-px w-6 shrink-0 bg-sidebar-border" />;
}

function RailNewChat({ isActive }: Readonly<{ isActive: boolean }>) {
  const { t } = useTranslation('common');
  // Starting a conversation is a write, so it is blocked without a
  // certificate. Existing chats stay reachable.
  const { isGated } = useAcademyAccessStatus();
  return (
    <RailLink
      to="/chat"
      label={t('sidebar.newChat')}
      icon={Plus}
      isActive={isActive}
      variant="fab"
      disabled={isGated}
      testId="sidebar-navigation-new-chat"
    />
  );
}

/** Not tied to manage_routines: notifications stay readable without it. */
function RailInbox({ isActive }: Readonly<{ isActive: boolean }>) {
  const routinesEnabled = useIsFeatureEnabled('routinesEnabled');
  if (!routinesEnabled) return null;
  return <RoutinesRailInbox isActive={isActive} />;
}

function RoutinesRailInbox({ isActive }: Readonly<{ isActive: boolean }>) {
  const { t } = useTranslation('common');
  const { unreadCount } = useUnreadNotificationCount();
  const unreadBadge = formatUnreadCount(unreadCount);
  return (
    <RailLink
      to="/inbox"
      label={t('sidebar.inbox')}
      icon={Inbox}
      isActive={isActive}
      testId="sidebar-inbox"
      badge={
        unreadBadge && (
          <RailBadge testId="sidebar-inbox-unread-count">
            {unreadBadge}
          </RailBadge>
        )
      }
    />
  );
}

/** Opens the marketplace inside Core (`/marketplace`), next to the rail. */
function RailMarketplace({ isActive }: Readonly<{ isActive: boolean }>) {
  const { t } = useTranslation('common');
  const marketplaceUrl = useSkillMarketplaceUrl();
  if (!marketplaceUrl) return null;
  return (
    <RailLink
      to="/marketplace"
      label={t('sidebar.marketplace')}
      icon={Store}
      isActive={isActive}
      testId="sidebar-marketplace"
    />
  );
}

function RailRoutines({ isActive }: Readonly<{ isActive: boolean }>) {
  const { t } = useTranslation('common');
  const authorization = useAuthorization();
  const routinesEnabled = useIsFeatureEnabled('routinesEnabled');
  if (!routinesEnabled || !authorization.can('manage_routines')) return null;
  return (
    <RailLink
      to="/routines"
      label={t('sidebar.routines')}
      icon={CalendarClock}
      isActive={isActive}
      testId="sidebar-navigation-routines"
    />
  );
}

function RailRecordings({ isActive }: Readonly<{ isActive: boolean }>) {
  const { t } = useTranslation('common');
  const recordingsEnabled = useIsFeatureEnabled('recordingsEnabled');
  if (!recordingsEnabled) return null;
  return (
    <RailLink
      to="/recordings"
      label={t('sidebar.recordings')}
      icon={NotebookPen}
      isActive={isActive}
      testId="sidebar-navigation-recordings"
    />
  );
}

function RailAcademy({ isActive }: Readonly<{ isActive: boolean }>) {
  const { t } = useTranslation('common');
  const academyAddonActive = useIsAcademyAddonActive();
  return (
    <RailLink
      {...(academyAddonActive
        ? { to: '/academy' }
        : { href: ACADEMY_LANDING_PAGE_URL })}
      label={t('sidebar.academy')}
      icon={GraduationCap}
      isActive={isActive}
    />
  );
}

function RailAdventCalendar({ isActive }: Readonly<{ isActive: boolean }>) {
  const { t } = useTranslation('common');
  const { isShown } = useAdventCalendar();
  if (!isShown) return null;
  return (
    <span className="advent-sidebar-item">
      <RailLink
        to="/advent-calendar"
        label={t('sidebar.adventCalendar')}
        icon={Gift}
        isActive={isActive}
        onClick={() => {
          if (!isActive) requestAdventIntro();
        }}
        testId="sidebar-advent-calendar"
      />
    </span>
  );
}

function RailLogo() {
  return (
    <Link
      to="/"
      aria-label="Ayunis Core"
      // The vertical wordmark gives way on short screens.
      className="relative block h-32 w-full [@media(max-height:760px)]:hidden"
    >
      {/* Rotated with absolute positioning so the unrotated width never
          widens the bar. Both variants, switched by CSS, so the logo follows
          a theme change immediately. */}
      <img
        src={brandFullLight}
        alt=""
        className="absolute top-1/2 left-1/2 w-32 max-w-none -translate-x-1/2 -translate-y-1/2 -rotate-90 dark:hidden"
      />
      <img
        src={brandFullDark}
        alt=""
        className="absolute top-1/2 left-1/2 hidden w-32 max-w-none -translate-x-1/2 -translate-y-1/2 -rotate-90 dark:block"
      />
    </Link>
  );
}

/**
 * The narrow bar that is always there: the main areas, the vertical logo and
 * the account menu. The area that is active decides what the sub-menu next
 * to it shows.
 */
export function NavigationRail({
  section,
  hasSubMenu,
}: Readonly<{ section: NavigationSection; hasSubMenu: boolean }>) {
  const { isMobile } = useSidebar();

  return (
    <div
      // 4rem (the 3rem icon width plus 1rem) ends where the content card
      // begins once the sub-menu collapses, so the dividing line and the
      // card's edge are one line. A fixed width, because the mobile sheet is
      // portaled outside the provider that sets --sidebar-width-icon. The
      // sidebar's own 8px inset sits on the left only, so pr-2 centres the
      // icons between the screen edge and that line.
      className="flex h-full w-16 shrink-0 flex-col items-center gap-2 py-2 pr-2"
      data-testid="sidebar-rail"
    >
      {!isMobile && <SidebarToggleButton disabled={!hasSubMenu} />}
      {/* The middle scrolls on short windows, so the account menu at the
          bottom always stays reachable. */}
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-2 overflow-y-auto py-0.5 [scrollbar-width:none] *:shrink-0">
        <ReleaseNotesButton />
        <RailDivider />
        {/* The main action stands apart from the areas under it. */}
        <div className="mb-3">
          <RailNewChat isActive={section === 'chat'} />
        </div>
        <RailInbox isActive={section === 'inbox'} />
        <RailRoutines isActive={section === 'routines'} />
        <RailRecordings isActive={section === 'recordings'} />
        <RailDivider />
        <RailMarketplace isActive={section === 'marketplace'} />
        <RailAcademy isActive={section === 'academy'} />
        <RailAdventCalendar isActive={section === 'advent-calendar'} />
      </div>

      <div className="flex shrink-0 flex-col items-center gap-6 pt-2">
        <RailLogo />
        <SidebarUserMenu />
      </div>
    </div>
  );
}
