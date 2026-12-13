import { createFileRoute } from '@tanstack/react-router';
import FeatureFlagsPage from '@/pages/super-admin-settings/feature-flags';

export const Route = createFileRoute(
  '/_authenticated/super-admin-settings/feature-flags/',
)({
  component: RouteComponent,
});

function RouteComponent() {
  return <FeatureFlagsPage />;
}
