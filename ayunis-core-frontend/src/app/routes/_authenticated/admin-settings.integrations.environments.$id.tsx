import { createFileRoute, redirect } from '@tanstack/react-router';
import { getEnvironmentsControllerGetQueryOptions } from '@ayunis/api-client';
import { EnvironmentDetailPage } from '@/pages/admin-settings/environment-detail';
import { getFeatureToggles } from './-routines-enabled-query';

export const Route = createFileRoute(
  '/_authenticated/admin-settings/integrations/environments/$id',
)({
  beforeLoad: async ({ context: { queryClient } }) => {
    const toggles = await getFeatureToggles(queryClient);
    if (!toggles.remoteEnvironmentsEnabled) {
      throw redirect({
        to: '/admin-settings/integrations',
        search: { tab: 'native' },
        replace: true,
      });
    }
  },
  loader: async ({ context: { queryClient }, params: { id } }) => {
    await queryClient.query(getEnvironmentsControllerGetQueryOptions(id));
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();
  return <EnvironmentDetailPage environmentId={id} />;
}
