import { useTranslation } from 'react-i18next';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
} from '@ayunis/ui/components/sidebar';
import { useRecordingsControllerFindAll } from '@ayunis/api-client/endpoints';
import { useOwnerSections } from '@/features/resource-ownership';
import { personalRecordingListParams } from '@/shared/api/recording-scopes';
import { formatDate } from '@/shared/lib/format-date';
import { SubMenu, SubMenuLink } from '@/shared/ui/sub-menu';

/** The recordings grouped by owner; the selected one opens next to it. */
export function RecordingsSectionNav() {
  const { t } = useTranslation('recordings');
  const { data } = useRecordingsControllerFindAll(personalRecordingListParams);
  const sections = useOwnerSections(data?.data ?? []);

  return (
    <SubMenu title={t('page.title')} testId="recordings-list">
      {sections.map((section) => (
        <SidebarGroup
          key={section.key}
          data-testid={`recordings-section-${section.testIdSuffix}`}
        >
          <SidebarGroupLabel>{section.heading}</SidebarGroupLabel>
          <SidebarMenu>
            {section.items.map((recording) => (
              <SubMenuLink
                key={recording.id}
                testId={`recording-card-${recording.id}`}
                link={{ to: '/recordings/$id', params: { id: recording.id } }}
                title={recording.name}
                description={formatDate(recording.createdAt)}
              />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </SubMenu>
  );
}
