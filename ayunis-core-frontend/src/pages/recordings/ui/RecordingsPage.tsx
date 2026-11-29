import { useTranslation } from 'react-i18next';
import { AudioLines } from 'lucide-react';
import { RecordingListNav } from '@/widgets/recording-list-nav';
import AppLayout from '@/layouts/app-layout';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import FullScreenMessageLayout from '@/layouts/full-screen-message-layout/ui/FullScreenMessageLayout';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import type { ChatStarterDefaults } from '@/widgets/chat-starter';
import CreateRecordingDialog from './CreateRecordingDialog';
import RecordingsEmptyState from './RecordingsEmptyState';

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
      action={<CreateRecordingDialog />}
    />
  );

  if (recordings.length === 0) {
    return (
      <AppLayout secondaryNav={<RecordingListNav />}>
        <FullScreenMessageLayout header={header}>
          <RecordingsEmptyState chatStarter={chatStarter} />
        </FullScreenMessageLayout>
      </AppLayout>
    );
  }

  return (
    <AppLayout secondaryNav={<RecordingListNav />}>
      <ContentAreaLayout
        contentHeader={header}
        contentArea={
          // The list is the recordings sub-menu next to the rail.
          <div
            className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground"
            data-testid="recordings-no-selection"
          >
            <AudioLines className="size-6" aria-hidden />
            {t('page.noSelection')}
          </div>
        }
      />
    </AppLayout>
  );
}
