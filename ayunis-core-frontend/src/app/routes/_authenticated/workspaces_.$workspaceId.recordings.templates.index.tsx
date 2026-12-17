import { createFileRoute, redirect } from '@tanstack/react-router';
import { RecordingTemplatesPage } from '@/pages/recording-templates';
import {
  getMyPermissionsControllerGetMineQueryKey,
  getRecordingTemplatesControllerFindAllQueryKey,
  getWorkspacesControllerFindOneQueryKey,
  myPermissionsControllerGetMine,
  recordingTemplatesControllerFindAll,
  workspacesControllerFindOne,
} from '@ayunis/api-client/endpoints';
import { workspaceRecordingTemplateListParams } from '@/features/recording-templates';
import { requireRecordingsEnabled } from './-recordings-enabled';

export const Route = createFileRoute(
  '/_authenticated/workspaces_/$workspaceId/recordings/templates/',
)({
  component: RouteComponent,
  loader: async ({ context: { queryClient }, params: { workspaceId } }) => {
    await requireRecordingsEnabled(queryClient);
    const params = workspaceRecordingTemplateListParams(workspaceId);
    try {
      const [workspace, templates] = await Promise.all([
        queryClient.query({
          queryKey: getWorkspacesControllerFindOneQueryKey(workspaceId),
          queryFn: () => workspacesControllerFindOne(workspaceId),
        }),
        queryClient.query({
          queryKey: getRecordingTemplatesControllerFindAllQueryKey(params),
          queryFn: () => recordingTemplatesControllerFindAll(params),
        }),
        queryClient.query({
          queryKey: getMyPermissionsControllerGetMineQueryKey(),
          queryFn: () => myPermissionsControllerGetMine(),
        }),
      ]);
      return { workspace, templates: templates.data };
    } catch {
      throw redirect({ to: '/workspaces' });
    }
  },
});

function RouteComponent() {
  const { workspace, templates } = Route.useLoaderData();
  return (
    <RecordingTemplatesPage
      key={workspace.id}
      workspace={workspace}
      templates={templates}
    />
  );
}
