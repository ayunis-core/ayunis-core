import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, Trash2 } from 'lucide-react';
import type {
  RecordingTemplateResponseDto,
  WorkspaceResponseDto,
} from '@ayunis/api-client/schemas';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import AppLayout from '@/layouts/app-layout';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import { useMyPermissions } from '@/features/permissions';
import {
  isOwnedRecordingTemplate,
  localizedRecordingTemplate,
  useCreateRecordingTemplate,
} from '@/features/recording-templates';
import {
  OwnerBadge,
  useResourceOwnership,
} from '@/features/resource-ownership';
import { getWorkspaceAccess } from '@/features/workspaces';
import { useConfirmation } from '@/widgets/confirmation-modal';
import ContentAreaHeader, {
  type BreadcrumbEntry,
} from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { RecordingTemplateCreateDialog } from '@/widgets/resource-create-dialog';
import { useDeleteRecordingTemplate } from '@/pages/recording-template/api/useDeleteRecordingTemplate';
import { useUpdateRecordingTemplate } from '@/pages/recording-template/api/useUpdateRecordingTemplate';
import { RecordingTemplatePropertiesCard } from './RecordingTemplatePropertiesCard';

/**
 * A template opened from the Meetings page or, with `workspace`, from a
 * workspace. Managers edit and delete it; everyone who may create templates
 * there can copy it, the built-in one included.
 */
export function RecordingTemplatePage({
  template,
  workspace,
}: Readonly<{
  template: RecordingTemplateResponseDto;
  workspace?: WorkspaceResponseDto;
}>) {
  const { t } = useTranslation('recording-templates');
  const { t: tRecordings } = useTranslation('recordings');
  const { t: tWorkspace } = useTranslation('workspace');
  const { confirm } = useConfirmation();
  const [isCopying, setIsCopying] = useState(false);
  const { can } = useMyPermissions();
  const ownership = useResourceOwnership('recording');
  const { updateTemplate, isUpdating } = useUpdateRecordingTemplate(
    template.id,
  );
  const { deleteTemplate, isDeleting } = useDeleteRecordingTemplate(
    template.id,
    workspace?.id,
  );
  const { createTemplate } = useCreateRecordingTemplate(workspace?.id);
  const content = localizedRecordingTemplate(template, t);

  const canManageWorkspace = workspace
    ? getWorkspaceAccess(workspace).canManage
    : false;
  const canCreate =
    can('manage_recordings') && (!workspace || canManageWorkspace);
  const canManage =
    isOwnedRecordingTemplate(template) &&
    (template.ownerType === 'workspace'
      ? canCreate
      : ownership.canManage(template));

  const listCrumbs: BreadcrumbEntry[] = workspace
    ? [
        { label: tWorkspace('page.breadcrumb'), href: '/workspaces' },
        { label: workspace.name, href: `/workspaces/${workspace.id}` },
        {
          label: tWorkspace('page.recordingsTab'),
          href: `/workspaces/${workspace.id}`,
          search: { tab: 'recordings' },
        },
        {
          label: t('page.title'),
          href: `/workspaces/${workspace.id}/recordings/templates`,
        },
      ]
    : [
        { label: tRecordings('page.title'), href: '/recordings' },
        { label: t('page.title'), href: '/recordings/templates' },
      ];

  const handleDelete = () =>
    confirm({
      title: t('delete.confirmTitle'),
      description: t('delete.confirmDescription', { name: template.name }),
      confirmText: t('delete.confirmText'),
      cancelText: t('delete.cancelText'),
      variant: 'destructive',
      onConfirm: () => deleteTemplate(),
    });

  return (
    <AppLayout>
      <ContentAreaLayout
        contentHeader={
          <ContentAreaHeader
            breadcrumbs={[...listCrumbs, { label: content.name }]}
            badge={
              isOwnedRecordingTemplate(template) ? (
                <OwnerBadge
                  resource={template}
                  testId="recording-template-owner-badge"
                />
              ) : (
                <Badge
                  variant="secondary"
                  data-testid="recording-template-owner-badge"
                  data-owner-type="builtIn"
                >
                  {t('builtIn.badge')}
                </Badge>
              )
            }
            action={
              <>
                {canCreate ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsCopying(true)}
                    data-testid="recording-template-copy"
                  >
                    <Copy />
                    {t('detail.copy')}
                  </Button>
                ) : null}
                {canManage ? (
                  <Button
                    variant="destructive-ghost"
                    size="icon"
                    onClick={handleDelete}
                    disabled={isDeleting}
                    aria-label={t('detail.delete')}
                    data-testid="recording-template-delete"
                  >
                    <Trash2 />
                  </Button>
                ) : null}
              </>
            }
          />
        }
        contentArea={
          <div className="grid gap-4">
            {template.ownerType === 'builtIn' ? (
              <p className="text-sm text-muted-foreground">
                {t('builtIn.readOnly')}
              </p>
            ) : null}
            <RecordingTemplatePropertiesCard
              key={template.id}
              content={content}
              disabled={!canManage}
              isSaving={isUpdating}
              onSave={updateTemplate}
            />
            {/* Mounted per copy, so it starts from the template as saved now. */}
            {canCreate && isCopying ? (
              <RecordingTemplateCreateDialog
                copyOf={content}
                open
                onOpenChange={setIsCopying}
                onCreate={createTemplate}
                ownerOptions={workspace ? undefined : ownership.options}
                isOwnerChoiceLoading={!workspace && ownership.isLoading}
              />
            ) : null}
          </div>
        }
      />
    </AppLayout>
  );
}
