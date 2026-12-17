import { useTranslation } from 'react-i18next';
import { LayoutTemplate } from 'lucide-react';
import type {
  RecordingTemplateResponseDto,
  WorkspaceResponseDto,
} from '@ayunis/api-client/schemas';
import AppLayout from '@/layouts/app-layout';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import { isOwnedRecordingTemplate } from '@/features/recording-templates';
import { OwnerSections } from '@/features/resource-ownership';
import { getWorkspaceAccess } from '@/features/workspaces';
import ContentAreaHeader, {
  type BreadcrumbEntry,
} from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { EmptyState } from '@/widgets/empty-state';
import { CreateRecordingTemplateButton } from './CreateRecordingTemplateButton';
import { RecordingTemplateListItem } from './RecordingTemplateListItem';

/**
 * From the Meetings page: the built-in template, then the personal,
 * organisation and team templates by owner. From a workspace: only its
 * templates.
 */
export function RecordingTemplatesPage({
  templates,
  workspace,
}: Readonly<{
  templates: RecordingTemplateResponseDto[];
  workspace?: WorkspaceResponseDto;
}>) {
  const { t } = useTranslation('recording-templates');
  const { t: tRecordings } = useTranslation('recordings');
  const { t: tWorkspace } = useTranslation('workspace');

  const breadcrumbs: BreadcrumbEntry[] = workspace
    ? [
        { label: tWorkspace('page.breadcrumb'), href: '/workspaces' },
        { label: workspace.name, href: `/workspaces/${workspace.id}` },
        {
          label: tWorkspace('page.recordingsTab'),
          href: `/workspaces/${workspace.id}`,
          search: { tab: 'recordings' },
        },
        { label: t('page.title') },
      ]
    : [
        { label: tRecordings('page.title'), href: '/recordings' },
        { label: t('page.title') },
      ];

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
            <WorkspaceTemplates templates={templates} workspace={workspace} />
          ) : (
            <OwnerTemplates templates={templates} />
          )
        }
      />
    </AppLayout>
  );
}

function OwnerTemplates({
  templates,
}: Readonly<{ templates: RecordingTemplateResponseDto[] }>) {
  const { t } = useTranslation('recording-templates');
  const builtIn = templates.filter(
    (template) => !isOwnedRecordingTemplate(template),
  );
  return (
    <div className="space-y-6" data-testid="recording-templates-list">
      <section
        className="space-y-3"
        data-testid="recording-templates-section-builtIn"
      >
        <h2 className="text-sm font-medium text-muted-foreground">
          {t('builtIn.section')}
        </h2>
        {builtIn.map((template) => (
          <RecordingTemplateListItem key={template.id} template={template} />
        ))}
      </section>
      <OwnerSections
        items={templates.filter(isOwnedRecordingTemplate)}
        testIdPrefix="recording-templates"
        renderItem={(template) => (
          <RecordingTemplateListItem key={template.id} template={template} />
        )}
      />
    </div>
  );
}

function WorkspaceTemplates({
  templates,
  workspace,
}: Readonly<{
  templates: RecordingTemplateResponseDto[];
  workspace: WorkspaceResponseDto;
}>) {
  const { t } = useTranslation('recording-templates');
  if (templates.length === 0) {
    return (
      <EmptyState
        testId="recording-templates-empty"
        icon={LayoutTemplate}
        title={t('page.title')}
        description={t('page.workspaceEmpty')}
      />
    );
  }
  return (
    <div className="space-y-3" data-testid="recording-templates-list">
      {templates.map((template) => (
        <RecordingTemplateListItem
          key={template.id}
          template={template}
          workspaceId={workspace.id}
        />
      ))}
    </div>
  );
}
