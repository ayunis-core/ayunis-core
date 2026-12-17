import { useTranslation } from 'react-i18next';
import type {
  RecordingTemplateDefaultResponseDto,
  RecordingTemplateResponseDto,
  WorkspaceResponseDto,
} from '@ayunis/api-client/schemas';
import AppLayout from '@/layouts/app-layout';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import { getWorkspaceAccess } from '@/features/workspaces';
import ContentAreaHeader, {
  type BreadcrumbEntry,
} from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { CreateRecordingTemplateButton } from './CreateRecordingTemplateButton';
import { OwnerRecordingTemplates } from './OwnerRecordingTemplates';
import { WorkspaceRecordingTemplates } from './WorkspaceRecordingTemplates';

/**
 * From the Meetings page: the built-in template, then the personal,
 * organisation and team templates by owner. From a workspace: only its
 * templates. Each owner shows its default.
 */
export function RecordingTemplatesPage({
  templates,
  defaults,
  workspace,
  orgTemplates = [],
}: Readonly<{
  templates: RecordingTemplateResponseDto[];
  defaults: RecordingTemplateDefaultResponseDto[];
  workspace?: WorkspaceResponseDto;
  /** In a workspace: the built-in and organisation templates it may default to. */
  orgTemplates?: RecordingTemplateResponseDto[];
}>) {
  const breadcrumbs = useListBreadcrumbs(workspace);

  return (
    <AppLayout>
      <ContentAreaLayout
        contentHeader={
          <ContentAreaHeader
            breadcrumbs={breadcrumbs}
            action={
              <CreateRecordingTemplateButton
                workspaceId={workspace?.id}
                canManageWorkspace={
                  workspace ? getWorkspaceAccess(workspace).canManage : false
                }
              />
            }
          />
        }
        contentArea={
          workspace ? (
            <WorkspaceRecordingTemplates
              templates={templates}
              orgTemplates={orgTemplates}
              defaults={defaults}
              workspace={workspace}
            />
          ) : (
            <OwnerRecordingTemplates
              templates={templates}
              defaults={defaults}
            />
          )
        }
      />
    </AppLayout>
  );
}

function useListBreadcrumbs(
  workspace?: WorkspaceResponseDto,
): BreadcrumbEntry[] {
  const { t } = useTranslation('recording-templates');
  const { t: tRecordings } = useTranslation('recordings');
  const { t: tWorkspace } = useTranslation('workspace');
  if (!workspace) {
    return [
      { label: tRecordings('page.title'), href: '/recordings' },
      { label: t('page.title') },
    ];
  }
  return [
    { label: tWorkspace('page.breadcrumb'), href: '/workspaces' },
    { label: workspace.name, href: `/workspaces/${workspace.id}` },
    {
      label: tWorkspace('page.recordingsTab'),
      href: `/workspaces/${workspace.id}`,
      search: { tab: 'recordings' },
    },
    { label: t('page.title') },
  ];
}
