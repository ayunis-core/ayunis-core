import { createFileRoute } from '@tanstack/react-router';
import CreditRatesPage from '@/pages/super-admin-settings/credit-rates';
import {
  getSuperAdminCreditRatesControllerFindAllQueryKey,
  superAdminCreditRatesControllerFindAll,
} from '@ayunis/api-client';

export const Route = createFileRoute(
  '/_authenticated/super-admin-settings/credit-rates/',
)({
  component: RouteComponent,
  loader: async ({ context: { queryClient } }) => {
    return {
      creditRates: await queryClient.query({
        queryKey: getSuperAdminCreditRatesControllerFindAllQueryKey(),
        queryFn: () => superAdminCreditRatesControllerFindAll(),
      }),
    };
  },
});

function RouteComponent() {
  const { creditRates } = Route.useLoaderData();
  return <CreditRatesPage creditRates={creditRates} />;
}
