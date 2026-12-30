import { createFileRoute } from '@tanstack/react-router';
import { IntegrationsSettingsPage } from '@/pages/admin-settings/integrations-settings';
import { integrationsSettingsSearchSchema } from '@/pages/admin-settings/integrations-settings/model/search';

export const Route = createFileRoute(
  '/_authenticated/admin-settings/integrations/',
)({
  validateSearch: integrationsSettingsSearchSchema,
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
