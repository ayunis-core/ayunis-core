import { useTranslation } from 'react-i18next';
import { CheckCheck, Megaphone } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import AppLayout from '@/layouts/app-layout';
import { NoSelectionHint } from '@/shared/ui/sub-menu';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import FullScreenMessageLayout from '@/layouts/full-screen-message-layout/ui/FullScreenMessageLayout';
import type { ReleaseNoteResponseDto } from '@ayunis/api-client/schemas';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { EmptyState } from '@/widgets/empty-state';
import { useReleaseNotes } from '@/pages/release-notes/api/useReleaseNotes';
import { useMarkAllReleaseNotesRead } from '@/pages/release-notes/api/useMarkAllReleaseNotesRead';

interface ReleaseNotesPageProps {
  releaseNotes: ReleaseNoteResponseDto[];
}

export default function ReleaseNotesPage(
  props: Readonly<ReleaseNotesPageProps>,
) {
  const { t } = useTranslation('release-notes');
  const { releaseNotes } = useReleaseNotes(props.releaseNotes);
  const markAllRead = useMarkAllReleaseNotesRead();
  const hasUnread = releaseNotes.some((releaseNote) => releaseNote.unread);
  const header = (
    <ContentAreaHeader
      breadcrumbs={[{ label: t('page.title') }]}
      action={
        <Button
          variant="outline"
          size="sm"
          data-testid="release-notes-mark-all-read"
          disabled={!hasUnread || markAllRead.isPending}
          onClick={() => markAllRead.mutate()}
        >
          <CheckCheck />
          {t('page.markAllRead')}
        </Button>
      }
    />
  );

  if (releaseNotes.length === 0) {
    return (
      <AppLayout>
        <FullScreenMessageLayout header={header}>
          <EmptyState
            title={t('emptyState.title')}
            description={t('emptyState.description')}
          />
        </FullScreenMessageLayout>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <ContentAreaLayout
        contentHeader={header}
        contentArea={
          <NoSelectionHint
            icon={Megaphone}
            text={t('page.noSelection')}
            testId="release-notes-no-selection"
          />
        }
      />
    </AppLayout>
  );
}
