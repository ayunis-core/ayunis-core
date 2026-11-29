import { Link, useLocation } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarMenuButton,
} from '@ayunis/ui/components/sidebar';
import { useRecordingsControllerFindAll } from '@ayunis/api-client/endpoints';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import { OwnerSections } from '@/features/resource-ownership';
import { personalRecordingListParams } from '@/shared/api/recording-scopes';
import { formatDate } from '@/shared/lib/format-date';

function RecordingLink({
  recording,
  isActive,
}: Readonly<{ recording: RecordingResponseDto; isActive: boolean }>) {
  return (
    <SidebarMenuButton asChild size="lg" isActive={isActive}>
      <Link
        to="/recordings/$id"
        params={{ id: recording.id }}
        data-testid={`recording-card-${recording.id}`}
      >
        <div className="grid min-w-0 flex-1 leading-tight">
          <span className="truncate font-medium">{recording.name}</span>
          <span className="truncate text-xs text-muted-foreground">
            {formatDate(recording.createdAt)}
          </span>
        </div>
      </Link>
    </SidebarMenuButton>
  );
}

/**
 * The recordings list as the sub-menu of the recordings area, grouped by
 * owner; the selected recording opens in the content area next to it.
 */
export function RecordingListNav() {
  const { t } = useTranslation('recordings');
  const { pathname } = useLocation();
  const { data } = useRecordingsControllerFindAll(personalRecordingListParams);
  const recordings = data?.data ?? [];

  return (
    <nav
      aria-label={t('page.title')}
      className="flex min-h-0 flex-1 flex-col"
      data-testid="recordings-list"
    >
      <SidebarHeader>
        <h2 className="px-2 pt-2 text-xs font-medium text-sidebar-foreground/70">
          {t('page.title')}
        </h2>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <OwnerSections
            items={recordings}
            testIdPrefix="recordings"
            renderItem={(recording) => (
              <RecordingLink
                key={recording.id}
                recording={recording}
                isActive={pathname === `/recordings/${recording.id}`}
              />
            )}
          />
        </SidebarGroup>
      </SidebarContent>
    </nav>
  );
}
