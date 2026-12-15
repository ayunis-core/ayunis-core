import { createFileRoute, redirect } from '@tanstack/react-router';
import { RecordingTemplatesPage } from '@/pages/recording-templates';
import {
  getMyPermissionsControllerGetMineQueryKey,
  getRecordingTemplateDefaultsControllerFindAllQueryKey,
  getRecordingTemplatesControllerFindAllQueryKey,
  getWorkspacesControllerFindOneQueryKey,
  myPermissionsControllerGetMine,
  recordingTemplateDefaultsControllerFindAll,
  recordingTemplatesControllerFindAll,
  workspacesControllerFindOne,
} from '@ayunis/api-client/endpoints';
import {
  isOwnedRecordingTemplate,
  personalRecordingTemplateListParams,
  workspaceRecordingTemplateListParams,
} from '@/features/recording-templates';
import { requireRecordingsEnabled } from './-recordings-enabled';

export const Route = createFileRoute(
  '/_authenticated/workspaces_/$workspaceId/recordings/templates/',
)({
  component: RouteComponent,
  loader: async ({ context: { queryClient }, params: { workspaceId } }) => {
    await requireRecordingsEnabled(queryClient);
    const params = workspaceRecordingTemplateListParams(workspaceId);
    try {
      const [workspace, templates, defaults, readable] = await Promise.all([
        queryClient.query({
          queryKey: getWorkspacesControllerFindOneQueryKey(workspaceId),
          queryFn: () => workspacesControllerFindOne(workspaceId),
        }),
        queryClient.query({
          queryKey: getRecordingTemplatesControllerFindAllQueryKey(params),
          queryFn: () => recordingTemplatesControllerFindAll(params),
        }),
        queryClient.query({
          queryKey:
            getRecordingTemplateDefaultsControllerFindAllQueryKey(params),
          queryFn: () => recordingTemplateDefaultsControllerFindAll(params),
        }),
        // The built-in and organisation templates the workspace may default to.
        queryClient.query({
          queryKey: getRecordingTemplatesControllerFindAllQueryKey(
            personalRecordingTemplateListParams,
          ),
          queryFn: () =>
            recordingTemplatesControllerFindAll(
              personalRecordingTemplateListParams,
            ),
        }),
        queryClient.query({
          queryKey: getMyPermissionsControllerGetMineQueryKey(),
          queryFn: () => myPermissionsControllerGetMine(),
        }),
      ]);
      return {
        workspace,
        templates: templates.data,
        defaults: defaults.data,
        orgTemplates: readable.data.filter(
          (template) =>
            !isOwnedRecordingTemplate(template) || template.ownerType === 'org',
        ),
      };
    } catch {
      throw redirect({ to: '/workspaces' });
    }
  },
});

function RouteComponent() {
  const { workspace, templates, defaults, orgTemplates } =
    Route.useLoaderData();
  return (
    <RecordingTemplatesPage
      key={workspace.id}
      workspace={workspace}
      templates={templates}
      defaults={defaults}
      orgTemplates={orgTemplates}
    />
  );
}
