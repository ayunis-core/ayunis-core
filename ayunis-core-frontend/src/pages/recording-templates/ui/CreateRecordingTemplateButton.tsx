import { useMyPermissions } from '@/features/permissions';
import { useCreateRecordingTemplate } from '@/features/recording-templates';
import { useResourceOwnership } from '@/features/resource-ownership';
import { RecordingTemplateCreateDialog } from '@/widgets/resource-create-dialog';

/**
 * In a workspace the template belongs to the workspace; elsewhere the user
 * chooses among the owners they manage.
 */
export function CreateRecordingTemplateButton({
  workspaceId,
  canManageWorkspace = false,
}: Readonly<{ workspaceId?: string; canManageWorkspace?: boolean }>) {
  const { createTemplate } = useCreateRecordingTemplate(workspaceId);
  const { can } = useMyPermissions();
  const { options, isLoading } = useResourceOwnership('recording');

  if (!can('manage_recordings')) return null;
  if (workspaceId && !canManageWorkspace) return null;
  return (
    <RecordingTemplateCreateDialog
      onCreate={createTemplate}
      ownerOptions={workspaceId ? undefined : options}
      isOwnerChoiceLoading={!workspaceId && isLoading}
      buttonTestId="recording-template-create"
    />
  );
}
