import { createFileRoute } from '@tanstack/react-router';
import { RecordingTemplatesPage } from '@/pages/recording-templates';
import {
  getMyPermissionsControllerGetMineQueryKey,
  getRecordingTemplateDefaultsControllerFindAllQueryKey,
  getRecordingTemplatesControllerFindAllQueryKey,
  getTeamsControllerListMyTeamsQueryKey,
  myPermissionsControllerGetMine,
  recordingTemplateDefaultsControllerFindAll,
  recordingTemplatesControllerFindAll,
  teamsControllerListMyTeams,
} from '@ayunis/api-client/endpoints';
import { personalRecordingTemplateListParams } from '@/features/recording-templates';
import { requireRecordingsEnabled } from './-recordings-enabled';

export const Route = createFileRoute('/_authenticated/recordings/templates/')({
  component: RouteComponent,
  loader: async ({ context: { queryClient } }) => {
    await requireRecordingsEnabled(queryClient);
    // Teams and permissions name the team sections and decide who may create
    // for which owner, so they are loaded before the first paint.
    const [templates, defaults] = await Promise.all([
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
        queryKey: getRecordingTemplateDefaultsControllerFindAllQueryKey(
          personalRecordingTemplateListParams,
        ),
        queryFn: () =>
          recordingTemplateDefaultsControllerFindAll(
            personalRecordingTemplateListParams,
          ),
      }),
      queryClient.query({
        queryKey: getTeamsControllerListMyTeamsQueryKey(),
        queryFn: () => teamsControllerListMyTeams(),
      }),
      queryClient.query({
        queryKey: getMyPermissionsControllerGetMineQueryKey(),
        queryFn: () => myPermissionsControllerGetMine(),
      }),
    ]);
    return { templates: templates.data, defaults: defaults.data };
  },
});

function RouteComponent() {
  const { templates, defaults } = Route.useLoaderData();
  return <RecordingTemplatesPage templates={templates} defaults={defaults} />;
}
