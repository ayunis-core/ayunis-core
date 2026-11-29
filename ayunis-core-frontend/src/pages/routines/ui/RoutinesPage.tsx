import { useTranslation } from 'react-i18next';
import AppLayout from '@/layouts/app-layout';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import FullScreenMessageLayout from '@/layouts/full-screen-message-layout/ui/FullScreenMessageLayout';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import type { ChatStarterDefaults } from '@/widgets/chat-starter';
import { useRoutines } from '@/features/routines';
import { RoutineListNav } from '@/widgets/routine-list-nav';
import { CalendarClock } from 'lucide-react';
import CreateRoutineMenu from './CreateRoutineMenu';
import RoutinesEmptyState from './RoutinesEmptyState';

interface RoutinesPageProps {
  chatStarter: ChatStarterDefaults;
}

export default function RoutinesPage({
  chatStarter,
}: Readonly<RoutinesPageProps>) {
  const { t } = useTranslation('routines');
  const { routines, isLoading } = useRoutines();

  if (!isLoading && routines.length === 0) {
    return (
      <AppLayout secondaryNav={<RoutineListNav />}>
        <FullScreenMessageLayout
          header={
            <ContentAreaHeader breadcrumbs={[{ label: t('page.title') }]} />
          }
        >
          <RoutinesEmptyState chatStarter={chatStarter} />
        </FullScreenMessageLayout>
      </AppLayout>
    );
  }

  return (
    <AppLayout secondaryNav={<RoutineListNav />}>
      <ContentAreaLayout
        contentHeader={
          <ContentAreaHeader
            breadcrumbs={[{ label: t('page.title') }]}
            action={<CreateRoutineMenu />}
          />
        }
        contentArea={
          // The list is the routines sub-menu next to the rail.
          <div
            className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground"
            data-testid="routines-no-selection"
          >
            <CalendarClock className="size-6" aria-hidden />
            {t('page.noSelection')}
          </div>
        }
      />
    </AppLayout>
  );
}
