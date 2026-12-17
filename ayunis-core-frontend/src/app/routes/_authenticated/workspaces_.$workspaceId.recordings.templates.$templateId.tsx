import { createFileRoute, redirect } from '@tanstack/react-router';
import { RecordingTemplatePage } from '@/pages/recording-template';
import {
  getMyPermissionsControllerGetMineQueryKey,
  getRecordingTemplatesControllerFindOneQueryKey,
  getWorkspacesControllerFindOneQueryKey,
  myPermissionsControllerGetMine,
  recordingTemplatesControllerFindOne,
  workspacesControllerFindOne,
} from '@ayunis/api-client/endpoints';
import { requireRecordingsEnabled } from './-recordings-enabled';

export const Route = createFileRoute(
  '/_authenticated/workspaces_/$workspaceId/recordings/templates/$templateId',
)({
  component: RouteComponent,
  loader: async ({
    context: { queryClient },
    params: { workspaceId, templateId },
  }) => {
    await requireRecordingsEnabled(queryClient);
    try {
      const [workspace, template] = await Promise.all([
        queryClient.query({
          queryKey: getWorkspacesControllerFindOneQueryKey(workspaceId),
          queryFn: () => workspacesControllerFindOne(workspaceId),
        }),
        queryClient.query({
          queryKey: getRecordingTemplatesControllerFindOneQueryKey(templateId),
          queryFn: () => recordingTemplatesControllerFindOne(templateId),
        }),
        queryClient.query({
          queryKey: getMyPermissionsControllerGetMineQueryKey(),
          queryFn: () => myPermissionsControllerGetMine(),
        }),
      ]);
      if (template.workspaceId !== workspaceId) {
        throw new Error('Template is outside the route workspace');
      }
      return { workspace, template };
    } catch {
      throw redirect({
        to: '/workspaces/$workspaceId/recordings/templates',
        params: { workspaceId },
      });
    }
  },
});

function RouteComponent() {
  const { workspace, template } = Route.useLoaderData();
  return (
    <RecordingTemplatePage
      key={template.id}
      workspace={workspace}
      template={template}
    />
  );
}
