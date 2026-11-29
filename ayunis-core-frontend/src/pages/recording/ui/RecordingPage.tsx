import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { RecordingListNav } from '@/widgets/recording-list-nav';
import AppLayout from '@/layouts/app-layout';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import { useMyPermissions } from '@/features/permissions';
import { getWorkspaceAccess } from '@/features/workspaces';
import {
  OwnerBadge,
  ownerOf,
  useResourceOwnership,
} from '@/features/resource-ownership';
import type {
  RecordingResponseDto,
  WorkspaceResponseDto,
} from '@ayunis/api-client/schemas';
import type { ChatStarterDefaults } from '@/widgets/chat-starter';
import { useConfirmation } from '@/widgets/confirmation-modal';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { ResourceOwnerCard } from '@/widgets/resource-owner-card';
import { RecordingPropertiesCard } from '@/widgets/resource-properties-card';
import { useDeleteRecording } from '@/pages/recordings/api/useDeleteRecording';
import {
  useChangeRecordingOwner,
  useRecording,
  useRenameRecording,
} from '@/pages/recording/api';
import { RecordingChatStarter } from './RecordingChatStarter';
import { RecordingTabs } from './RecordingTabs';

export function RecordingPage({
  recording: loaded,
  workspace,
  chatStarter,
}: Readonly<{
  recording: RecordingResponseDto;
  /** The owning workspace of a workspace recording. */
  workspace?: WorkspaceResponseDto;
  chatStarter: ChatStarterDefaults;
}>) {
  const recording = useRecording(loaded);
  const { t } = useTranslation('recordings');
  const { t: tWorkspace } = useTranslation('workspace');
  const navigate = useNavigate();
  const { confirm } = useConfirmation();
  const { can } = useMyPermissions();
  const { canManage, labelOf } = useResourceOwnership('recording');
  const { renameRecording } = useRenameRecording(recording.id);
  const { changeOwner } = useChangeRecordingOwner(recording.id);
  const deleteRecording = useDeleteRecording(() => {
    void (workspace
      ? navigate({
          to: '/workspaces/$workspaceId',
          params: { workspaceId: workspace.id },
          search: { tab: 'recordings' },
        })
      : navigate({ to: '/recordings' }));
  });

  // Workspace recordings are written with the workspace's manage permission,
  // as for its skills and knowledge bases.
  const isManageable = workspace
    ? can('manage_recordings') && getWorkspaceAccess(workspace).canManage
    : canManage(recording);
  const owner = ownerOf(recording);
  const ownerLabel = owner
    ? labelOf(owner)
    : t('detail.properties.workspaceOwner', { name: workspace?.name ?? '' });

  const breadcrumbs = workspace
    ? [
        { label: tWorkspace('page.breadcrumb'), href: '/workspaces' },
        { label: workspace.name, href: `/workspaces/${workspace.id}` },
        {
          label: tWorkspace('page.recordingsTab'),
          href: `/workspaces/${workspace.id}`,
          search: { tab: 'recordings' },
        },
        { label: recording.name },
      ]
    : [
        { label: t('page.title'), href: '/recordings' },
        { label: recording.name },
      ];

  const handleDelete = () =>
    confirm({
      title: t('confirmDelete.title'),
      description: t('confirmDelete.description', { name: recording.name }),
      confirmText: t('confirmDelete.confirmText'),
      cancelText: t('confirmDelete.cancelText'),
      variant: 'destructive',
      onConfirm: () => deleteRecording.mutate(recording.id),
    });

  return (
    <AppLayout secondaryNav={<RecordingListNav />}>
      <ContentAreaLayout
        fillHeight
        contentHeader={
          <ContentAreaHeader
            breadcrumbs={breadcrumbs}
            badge={
              <OwnerBadge
                resource={recording}
                testId="recording-detail-owner-badge"
              />
            }
            action={
              isManageable ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={handleDelete}
                      disabled={deleteRecording.isPending}
                      aria-label={t('detail.deleteLabel')}
                      data-testid="recording-detail-delete"
                    >
                      <Trash2 />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t('detail.deleteLabel')}</TooltipContent>
                </Tooltip>
              ) : undefined
            }
          />
        }
        contentArea={
          <div
            data-testid="recording-page"
            className="flex min-h-0 flex-1 flex-col gap-6"
          >
            <RecordingTabs
              recording={recording}
              canManage={isManageable}
              configuration={
                <>
                  {isManageable && (
                    <ResourceOwnerCard
                      kind="recording"
                      resource={recording}
                      onChange={changeOwner}
                    />
                  )}
                  <RecordingPropertiesCard
                    key={`${recording.id}-${recording.updatedAt}`}
                    recording={recording}
                    ownerLabel={ownerLabel}
                    onRename={renameRecording}
                    disabled={!isManageable}
                  />
                </>
              }
            />
            <RecordingChatStarter
              recording={recording}
              selectedModelId={chatStarter.selectedModelId}
            />
          </div>
        }
      />
    </AppLayout>
  );
}
