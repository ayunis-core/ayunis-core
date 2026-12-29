import { createFileRoute, redirect } from '@tanstack/react-router';
import { IntegrationsSettingsPage } from '@/pages/admin-settings/integrations-settings';
import { integrationsSettingsSearchSchema } from '@/pages/admin-settings/integrations-settings/model/search';
import { getFeatureToggles } from './-routines-enabled-query';

export const Route = createFileRoute(
  '/_authenticated/admin-settings/integrations/',
)({
  validateSearch: integrationsSettingsSearchSchema,
  beforeLoad: async ({ search, context: { queryClient } }) => {
    if (search.tab !== 'remote-environments') return;
    const toggles = await getFeatureToggles(queryClient);
    if (!toggles.remoteEnvironmentsEnabled) {
      throw redirect({
        to: '/admin-settings/integrations',
        search: { tab: 'native' },
        replace: true,
      });
    }
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { tab, page = 1, integration } = Route.useSearch();
  return (
    <IntegrationsSettingsPage
      tab={tab}
      page={page}
      integrationId={integration}
    />
  );
}
