import { createFileRoute } from '@tanstack/react-router';
import OparlSystemsPage from '@/pages/super-admin-settings/oparl';

export const Route = createFileRoute(
  '/_authenticated/super-admin-settings/oparl/',
)({
  component: OparlSystemsPage,
});
