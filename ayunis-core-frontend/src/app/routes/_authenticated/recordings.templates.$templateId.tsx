import { createFileRoute, redirect } from '@tanstack/react-router';
import { RecordingTemplatePage } from '@/pages/recording-template';
import {
  getMyPermissionsControllerGetMineQueryKey,
  getRecordingTemplatesControllerFindOneQueryKey,
  getTeamsControllerListMyTeamsQueryKey,
  myPermissionsControllerGetMine,
  recordingTemplatesControllerFindOne,
  teamsControllerListMyTeams,
} from '@ayunis/api-client/endpoints';
import { requireRecordingsEnabled } from './-recordings-enabled';

export const Route = createFileRoute(
  '/_authenticated/recordings/templates/$templateId',
)({
  component: RouteComponent,
  loader: async ({ context: { queryClient }, params: { templateId } }) => {
    await requireRecordingsEnabled(queryClient);
    const template = await queryClient
      .query({
        queryKey: getRecordingTemplatesControllerFindOneQueryKey(templateId),
        queryFn: () => recordingTemplatesControllerFindOne(templateId),
      })
      .catch(() => {
        throw redirect({ to: '/recordings/templates' });
      });
    if (template.workspaceId) {
      throw redirect({
        to: '/workspaces/$workspaceId/recordings/templates/$templateId',
        params: { workspaceId: template.workspaceId, templateId },
      });
    }
    // Teams and permissions decide who may manage team and organization
    // templates, so they are loaded before the first paint.
    await Promise.all([
      queryClient.query({
        queryKey: getTeamsControllerListMyTeamsQueryKey(),
        queryFn: () => teamsControllerListMyTeams(),
      }),
      queryClient.query({
        queryKey: getMyPermissionsControllerGetMineQueryKey(),
        queryFn: () => myPermissionsControllerGetMine(),
      }),
    ]);
    return { template };
  },
});

function RouteComponent() {
  const { template } = Route.useLoaderData();
  return <RecordingTemplatePage key={template.id} template={template} />;
}
