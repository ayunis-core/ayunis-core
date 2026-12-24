import { Link, useNavigate, useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  History,
  useHistoryState,
  type HistoryPaginationProps,
} from '@ayunis/chat/ui';
import { EmptyState } from '@/widgets/empty-state';

interface RoutineChatsTabProps {
  routineId: string;
  page: number;
}

export function RoutineChatsTab({
  routineId,
  page,
}: Readonly<RoutineChatsTabProps>) {
  const navigate = useNavigate();
  const router = useRouter();
  const pageLocation = (next: number) =>
    ({
      to: '/routines/$routineId',
      params: { routineId },
      search: { tab: 'chats', page: next },
    }) as const;

  return (
    <History.Root
      filters={{ routineId }}
      pagination={{
        page,
        onPage: (next) => void navigate(pageLocation(next)),
      }}
      onSelect={(threadId) =>
        void navigate({ to: '/chats/$threadId', params: { threadId } })
      }
      hrefFor={(threadId) =>
        router.buildLocation({ to: '/chats/$threadId', params: { threadId } })
          .href
      }
    >
      <RoutineChats
        pageLink={(next, children) => (
          <Link {...pageLocation(next)}>{children}</Link>
        )}
      />
    </History.Root>
  );
}

function RoutineChats({
  pageLink,
}: Readonly<{ pageLink: HistoryPaginationProps['renderLink'] }>) {
  const { t } = useTranslation('routines');
  const { empty, failed, page } = useHistoryState();
  // As before, a first page that failed to load reads as no chats.
  if (empty || (failed && page === 1)) {
    return (
      <EmptyState
        title={t('detail.chatsEmpty.title')}
        description={t('detail.chatsEmpty.description')}
      />
    );
  }
  return (
    <div className="space-y-4">
      <div data-testid="routine-chats-list">
        <History.List>
          <History.Item deletable={false} testId="routine-chat-item" />
        </History.List>
      </div>
      <History.Pagination renderLink={pageLink} />
    </div>
  );
}
