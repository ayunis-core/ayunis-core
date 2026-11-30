import { Gift } from 'lucide-react';
import { Link, useLocation } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  SidebarMenuButton,
  SidebarMenuItem,
} from '@ayunis/ui/components/sidebar';
import {
  requestAdventIntro,
  useAdventCalendar,
} from '@/features/advent-calendar';
import './advent-calendar-sidebar-item.css';

export function AdventCalendarSidebarItem() {
  const { t } = useTranslation('common');
  const location = useLocation();
  const { isShown } = useAdventCalendar();
  if (!isShown) return null;
  const isActive = location.pathname.startsWith('/advent-calendar');

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive}>
        <Link
          to="/advent-calendar"
          className="advent-sidebar-item"
          onClick={() => {
            if (!isActive) requestAdventIntro();
          }}
          data-testid="sidebar-advent-calendar"
        >
          <Gift />
          <span>{t('sidebar.adventCalendar')}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
