import { useTranslation } from 'react-i18next';
import AppLayout from '@/layouts/app-layout';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import FullScreenMessageLayout from '@/layouts/full-screen-message-layout/ui/FullScreenMessageLayout';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { HelpLink } from '@/shared/ui/help-link/HelpLink';
import { ManageRecordingTemplatesButton } from '@/features/recording-templates';
import type { ChatStarterDefaults } from '@/widgets/chat-starter';
import CreateRecordingDialog from './CreateRecordingDialog';
import RecordingsEmptyState from './RecordingsEmptyState';
import RecordingsTimeline from './RecordingsTimeline';

interface RecordingsPageProps {
  recordings: RecordingResponseDto[];
  chatStarter: ChatStarterDefaults;
}

export default function RecordingsPage({
  recordings,
  chatStarter,
}: Readonly<RecordingsPageProps>) {
  const { t } = useTranslation('recordings');
  const header = (
    <ContentAreaHeader
      breadcrumbs={[{ label: t('page.title') }]}
      action={
        <div className="flex min-w-0 w-full flex-wrap items-center justify-end gap-2">
          <HelpLink path="meetings/" />
          <ManageRecordingTemplatesButton />
          <CreateRecordingDialog />
        </div>
      }
    />
  );

  if (recordings.length === 0) {
    return (
      <AppLayout>
        <FullScreenMessageLayout header={header}>
          <RecordingsEmptyState chatStarter={chatStarter} />
        </FullScreenMessageLayout>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <ContentAreaLayout
        contentHeader={header}
        contentArea={<RecordingsTimeline recordings={recordings} />}
      />
    </AppLayout>
  );
}
