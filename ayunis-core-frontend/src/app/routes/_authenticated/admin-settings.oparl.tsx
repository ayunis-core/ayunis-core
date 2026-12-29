import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/admin-settings/oparl')({
  beforeLoad: () => {
    throw redirect({
      to: '/admin-settings/integrations',
      search: { tab: 'native' },
      replace: true,
    });
  },
});
