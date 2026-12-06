import { useTranslation } from 'react-i18next';
import { SidebarGroup, SidebarMenu } from '@ayunis/ui/components/sidebar';
import { RoutineScheduleSummary, useRoutines } from '@/features/routines';
import { SubMenu, SubMenuLink } from '@/shared/ui/sub-menu';

/** The routines; the selected one opens next to the list. */
export function RoutinesSectionNav() {
  const { t } = useTranslation('routines');
  const { routines } = useRoutines();

  return (
    <SubMenu title={t('page.title')} testId="routines-list">
      <SidebarGroup>
        <SidebarMenu>
          {routines.map((routine) => (
            <SubMenuLink
              key={routine.id}
              testId="routine-card"
              link={{
                to: '/routines/$routineId',
                params: { routineId: routine.id },
              }}
              title={routine.name}
              description={
                <RoutineScheduleSummary schedule={routine.schedule} />
              }
            />
          ))}
        </SidebarMenu>
      </SidebarGroup>
    </SubMenu>
  );
}
