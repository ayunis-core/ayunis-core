import { useTranslation } from 'react-i18next';
import { SidebarGroup, SidebarMenu } from '@ayunis/ui/components/sidebar';
import { useReleaseNotesControllerFindAll } from '@ayunis/api-client/endpoints';
import { formatReleaseNoteDate } from '@/features/release-notes';
import { SubMenu, SubMenuLink } from '@/shared/ui/sub-menu';

/** Every product update, newest first; the selected one opens next to it. */
export function NewsSectionNav() {
  const { t, i18n } = useTranslation('release-notes');
  const { data: releaseNotes = [] } = useReleaseNotesControllerFindAll();

  return (
    <SubMenu title={t('page.title')} testId="release-notes">
      <SidebarGroup>
        <SidebarMenu>
          {releaseNotes.map((releaseNote) => (
            <SubMenuLink
              key={releaseNote.id}
              testId="release-note-item"
              data-unread={releaseNote.unread}
              link={{
                to: '/news/$releaseNoteId',
                params: { releaseNoteId: releaseNote.id },
              }}
              title={releaseNote.headline}
              description={formatReleaseNoteDate(
                releaseNote.date,
                i18n.language,
              )}
              unreadLabel={releaseNote.unread ? t('list.unread') : undefined}
            />
          ))}
        </SidebarMenu>
      </SidebarGroup>
    </SubMenu>
  );
}
