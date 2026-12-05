import { Link, useLocation } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@ayunis/ui/components/sidebar';
import {
  RoutineScheduleSummary,
  useRoutines,
  type Routine,
} from '@/features/routines';

function RoutineListItem({
  routine,
  isActive,
}: Readonly<{ routine: Routine; isActive: boolean }>) {
  return (
    <SidebarMenuItem data-testid="routine-card">
      <SidebarMenuButton asChild size="lg" isActive={isActive}>
        <Link to="/routines/$routineId" params={{ routineId: routine.id }}>
          <div className="grid min-w-0 flex-1 leading-tight">
            <span
              className="truncate font-medium"
              data-testid="routine-card-name"
            >
              {routine.name}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              <RoutineScheduleSummary schedule={routine.schedule} />
            </span>
          </div>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/**
 * The routines list as the sub-menu of the routines area; the selected
 * routine opens in the content area next to it.
 */
export function RoutineListNav() {
  const { t } = useTranslation('routines');
  const { pathname } = useLocation();
  const { routines } = useRoutines();

  return (
    <nav
      aria-label={t('page.title')}
      className="flex min-h-0 flex-1 flex-col"
      data-testid="routines-list"
    >
      <SidebarHeader>
        <h2 className="px-2 pt-2 text-xs font-medium text-sidebar-foreground/70">
          {t('page.title')}
        </h2>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {routines.map((routine) => (
              <RoutineListItem
                key={routine.id}
                routine={routine}
                isActive={pathname === `/routines/${routine.id}`}
              />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </nav>
  );
}
