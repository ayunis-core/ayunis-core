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
import { useReleaseNotesControllerFindAll } from '@ayunis/api-client/endpoints';
import type { ReleaseNoteResponseDto } from '@ayunis/api-client/schemas';
import { formatReleaseNoteDate } from '@/features/release-notes';

function NewsItem({
  releaseNote,
  isActive,
}: Readonly<{ releaseNote: ReleaseNoteResponseDto; isActive: boolean }>) {
  const { t, i18n } = useTranslation('release-notes');

  return (
    <SidebarMenuItem
      data-testid="release-note-item"
      data-unread={releaseNote.unread}
    >
      <SidebarMenuButton asChild size="lg" isActive={isActive}>
        <Link
          to="/news/$releaseNoteId"
          params={{ releaseNoteId: releaseNote.id }}
        >
          <div className="grid min-w-0 flex-1 leading-tight">
            <span
              className="truncate font-medium"
              data-testid="release-note-item-headline"
            >
              {releaseNote.headline}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {formatReleaseNoteDate(releaseNote.date, i18n.language)}
            </span>
          </div>
          {releaseNote.unread && (
            <span
              className="size-2 shrink-0 rounded-full bg-brand"
              role="img"
              aria-label={t('list.unread')}
              data-testid="release-note-unread-dot"
            />
          )}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/**
 * The sub-menu of the news area: every product update, newest first. The
 * selected update opens in the content area next to it.
 */
export function NewsSectionNav() {
  const { t } = useTranslation('release-notes');
  const { pathname } = useLocation();
  const { data: releaseNotes = [] } = useReleaseNotesControllerFindAll();

  return (
    <nav
      aria-label={t('page.title')}
      className="flex min-h-0 flex-1 flex-col"
      data-testid="release-notes"
    >
      <SidebarHeader>
        <h2 className="px-2 pt-2 text-xs font-medium text-sidebar-foreground/70">
          {t('page.title')}
        </h2>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {releaseNotes.map((releaseNote) => (
              <NewsItem
                key={releaseNote.id}
                releaseNote={releaseNote}
                isActive={pathname === `/news/${releaseNote.id}`}
              />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </nav>
  );
}
