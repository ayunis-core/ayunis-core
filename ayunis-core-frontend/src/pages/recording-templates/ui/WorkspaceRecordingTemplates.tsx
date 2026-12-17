import { useTranslation } from 'react-i18next';
import { NotepadTextDashed } from 'lucide-react';
import type {
  RecordingTemplateDefaultResponseDto,
  RecordingTemplateResponseDto,
  WorkspaceResponseDto,
} from '@ayunis/api-client/schemas';
import { useMyPermissions } from '@/features/permissions';
import { getWorkspaceAccess } from '@/features/workspaces';
import { EmptyState } from '@/widgets/empty-state';
import { RecordingTemplateDefaultMarker } from './RecordingTemplateDefaultMarker';
import { RecordingTemplateDefaultMenu } from './RecordingTemplateDefaultMenu';
import { RecordingTemplateListItem } from './RecordingTemplateListItem';
import { WorkspaceRecordingTemplateDefaultSelect } from './WorkspaceRecordingTemplateDefaultSelect';

/** The workspace's templates and its default, which managers choose. */
export function WorkspaceRecordingTemplates({
  templates,
  orgTemplates,
  defaults,
  workspace,
}: Readonly<{
  templates: RecordingTemplateResponseDto[];
  orgTemplates: RecordingTemplateResponseDto[];
  defaults: RecordingTemplateDefaultResponseDto[];
  workspace: WorkspaceResponseDto;
}>) {
  const { can } = useMyPermissions();
  const owner = { ownerType: 'workspace', workspaceId: workspace.id } as const;
  const canManage =
    can('manage_recordings') && getWorkspaceAccess(workspace).canManage;

  return (
    <div className="space-y-6">
      {canManage ? (
        <WorkspaceRecordingTemplateDefaultSelect
          workspaceId={workspace.id}
          workspaceName={workspace.name}
          templates={templates}
          orgTemplates={orgTemplates}
          defaults={defaults}
        />
      ) : (
        <RecordingTemplateDefaultMarker owner={owner} defaults={defaults} />
      )}
      <WorkspaceTemplateList
        templates={templates}
        defaults={defaults}
        workspaceId={workspace.id}
        canManage={canManage}
      />
    </div>
  );
}

function WorkspaceTemplateList({
  templates,
  defaults,
  workspaceId,
  canManage,
}: Readonly<{
  templates: RecordingTemplateResponseDto[];
  defaults: RecordingTemplateDefaultResponseDto[];
  workspaceId: string;
  canManage: boolean;
}>) {
  const { t } = useTranslation('recording-templates');
  const owner = { ownerType: 'workspace', workspaceId } as const;
  if (templates.length === 0) {
    return (
      <EmptyState
        testId="recording-templates-empty"
        icon={NotepadTextDashed}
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
          workspaceId={workspaceId}
          actions={
            <RecordingTemplateDefaultMenu
              template={template}
              owners={canManage ? [owner] : []}
              defaults={defaults}
              labelOf={() => t('defaults.menu.workspace')}
            />
          }
        />
      ))}
    </div>
  );
}
