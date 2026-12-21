import { Link, useNavigate } from '@tanstack/react-router';
import OrgLifecycleFilter from './OrgLifecycleFilter';
import OrgLifecycleSummary from './OrgLifecycleSummary';
import { useTranslation } from 'react-i18next';
import SuperAdminSettingsLayout from '@/pages/super-admin-settings/super-admin-settings-layout';
import CreateOrgDialog from './CreateOrgDialog';
import OrgsTable from './OrgsTable';
import OrgsSearch from './OrgsSearch';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import type {
  SuperAdminOrgOverviewResponseDto,
  PaginationDto,
  OrgLifecycleCountsDto,
  OrgLifecycleFilter as OrgLifecycleFilterValue,
  OrgsSortField,
} from '@ayunis/api-client';
import { usePaginationLabels } from '@/shared/hooks/usePaginationLabels';
import type { TableSort } from '@/shared/lib/table-sort';

interface SuperAdminOrgsPageProps {
  orgs: SuperAdminOrgOverviewResponseDto[];
  pagination?: PaginationDto;
  lifecycleCounts?: OrgLifecycleCountsDto;
  search?: string;
  lifecycle: OrgLifecycleFilterValue;
  currentPage: number;
  sort: TableSort<OrgsSortField>;
}

export default function SuperAdminOrgsPage({
  orgs,
  pagination,
  lifecycleCounts,
  search,
  lifecycle,
  currentPage,
  sort,
}: Readonly<SuperAdminOrgsPageProps>) {
  const paginationLabels = usePaginationLabels();
  const { t } = useTranslation('super-admin-settings-layout');
  const navigate = useNavigate({ from: '/super-admin-settings/orgs/' });
  const total = pagination?.total ?? 0;
  const limit = pagination?.limit ?? 25;
  const totalPages = Math.ceil(total / limit);

  return (
    <SuperAdminSettingsLayout
      pageTitle={t('layout.orgs')}
      action={<CreateOrgDialog />}
    >
      <div className="space-y-4">
        <OrgsTable
          orgs={orgs}
          sort={sort}
          onSort={(next) =>
            void navigate({
              search: (previous) => ({ ...previous, ...next, page: undefined }),
            })
          }
          searchSlot={
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <OrgsSearch search={search} />
                <OrgLifecycleFilter lifecycle={lifecycle} />
              </div>
              {lifecycleCounts && (
                <OrgLifecycleSummary counts={lifecycleCounts} />
              )}
            </div>
          }
        />
        <PaginationControls
          className="mt-6"
          currentPage={currentPage}
          totalPages={totalPages}
          labels={paginationLabels}
          renderLink={(page, children) => (
            <Link
              to="/super-admin-settings/orgs"
              search={{
                ...sort,
                search: search || undefined,
                orgLifecycle: lifecycle,
                page,
              }}
            >
              {children}
            </Link>
          )}
        />
      </div>
    </SuperAdminSettingsLayout>
  );
}
