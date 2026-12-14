import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import {
  getSuperAdminCreditRatesControllerFindOneQueryKey,
  getSuperAdminCreditRatesControllerFindOrgsQueryKey,
  superAdminCreditRatesControllerFindOne,
  superAdminCreditRatesControllerFindOrgs,
} from '@ayunis/api-client';
import CreditRatePage from '@/pages/super-admin-settings/credit-rate';

const ORGS_PER_PAGE = 25;

const searchSchema = z.object({
  page: z.number().min(1).optional().catch(1),
});

export const Route = createFileRoute(
  '/_authenticated/super-admin-settings/credit-rates/$id',
)({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  component: RouteComponent,
  loader: async ({
    context: { queryClient },
    params: { id },
    deps: { page = 1 },
  }) => {
    const orgsParams = {
      limit: ORGS_PER_PAGE,
      offset: (page - 1) * ORGS_PER_PAGE,
    };
    // Assignments change on the org page and edits on the list page, neither
    // of which invalidates these queries.
    const [creditRate, orgsResponse] = await Promise.all([
      queryClient.query({
        queryKey: getSuperAdminCreditRatesControllerFindOneQueryKey(id),
        queryFn: () => superAdminCreditRatesControllerFindOne(id),
        staleTime: 0,
      }),
      queryClient.query({
        queryKey: getSuperAdminCreditRatesControllerFindOrgsQueryKey(
          id,
          orgsParams,
        ),
        queryFn: () => superAdminCreditRatesControllerFindOrgs(id, orgsParams),
        staleTime: 0,
      }),
    ]);
    const lastPage = Math.max(
      1,
      Math.ceil((orgsResponse.pagination.total ?? 0) / ORGS_PER_PAGE),
    );
    if (page > lastPage) {
      throw redirect({
        to: '/super-admin-settings/credit-rates/$id',
        params: { id },
        search: { page: lastPage === 1 ? undefined : lastPage },
      });
    }
    return { creditRate, orgsResponse, page, lastPage };
  },
});

function RouteComponent() {
  const { creditRate, orgsResponse, page, lastPage } = Route.useLoaderData();
  return (
    <CreditRatePage
      creditRate={creditRate}
      orgs={orgsResponse.data}
      currentPage={page}
      totalPages={lastPage}
    />
  );
}
