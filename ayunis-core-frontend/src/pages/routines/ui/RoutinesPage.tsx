import { useTranslation } from 'react-i18next';
import AppLayout from '@/layouts/app-layout';
import { NoSelectionHint } from '@/shared/ui/sub-menu';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import FullScreenMessageLayout from '@/layouts/full-screen-message-layout/ui/FullScreenMessageLayout';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import type { ChatStarterDefaults } from '@/widgets/chat-starter';
import { useRoutines } from '@/features/routines';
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
      <AppLayout>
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
    <AppLayout>
      <ContentAreaLayout
        contentHeader={
          <ContentAreaHeader
            breadcrumbs={[{ label: t('page.title') }]}
            action={<CreateRoutineMenu />}
          />
        }
        contentArea={
          <NoSelectionHint
            icon={CalendarClock}
            text={t('page.noSelection')}
            testId="routines-no-selection"
          />
        }
      />
    </AppLayout>
  );
}
