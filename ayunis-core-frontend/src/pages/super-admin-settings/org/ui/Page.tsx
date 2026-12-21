import SuperAdminSettingsLayout from '@/pages/super-admin-settings/super-admin-settings-layout';
import type {
  SuperAdminOrgOverviewResponseDto,
  SubscriptionResponseDto,
  UserResponseDto,
  SuperAdminTrialResponseDto,
  PaginationDto,
  InviteResponseDto,
} from '@ayunis/api-client';
import UsersTable from './UsersTable';
import OrgDetails from './OrgDetails';
import ModelsSection from './ModelsSection';
import CrawlDomainsSection from './CrawlDomainsSection';
import AddonsSection from './AddonsSection';
import FeaturesSection from './FeaturesSection';
import TrialSection from './TrialSection';
import NoTrialSection from './NoTrialSection';
import UsageTab from './UsageTab';
import SsoSection from './SsoSection';
import SubscriptionsTab from './SubscriptionsTab';
import type { SubscriptionHistoryItem } from '@/pages/super-admin-settings/org/model/types';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@ayunis/ui/components/tabs';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useCallback } from 'react';
import SuperAdminInvitesSection from './SuperAdminInvitesSection';
import SuperAdminInvitesSearch from './SuperAdminInvitesSearch';
import type { InvitesSortField, OrgUsersSortField } from '@ayunis/api-client';
import { usePaginationLabels } from '@/shared/hooks/usePaginationLabels';
import type { TableSort } from '@/shared/lib/table-sort';

interface SuperAdminSettingsOrgPageProps {
  org: SuperAdminOrgOverviewResponseDto;
  users: UserResponseDto[];
  usersPagination?: PaginationDto;
  usersSearch?: string;
  usersCurrentPage: number;
  invites: InviteResponseDto[];
  invitesPagination?: PaginationDto;
  invitesSearch?: string;
  invitesCurrentPage: number;
  usersSort: TableSort<OrgUsersSortField>;
  invitesSort: TableSort<InvitesSortField>;
  subscription: SubscriptionResponseDto | null;
  subscriptionHistory?: SubscriptionHistoryItem[];
  activeSubscriptionCount?: number;
  trial: SuperAdminTrialResponseDto | null;
  initialTab?:
    | 'org'
    | 'users'
    | 'subscriptions'
    | 'models'
    | 'trials'
    | 'usage'
    | 'crawl-domains'
    | 'addons'
    | 'features'
    | 'sso';
}
export default function SuperAdminSettingsOrgPage({
  org,
  users,
  usersPagination,
  usersSearch,
  usersCurrentPage,
  invites,
  invitesPagination,
  invitesSearch,
  invitesCurrentPage,
  usersSort,
  invitesSort,
  subscription,
  subscriptionHistory = [],
  activeSubscriptionCount = 0,
  trial,
  initialTab = 'org',
}: Readonly<SuperAdminSettingsOrgPageProps>) {
  const paginationLabels = usePaginationLabels();
  const { t } = useTranslation('super-admin-settings-org');
  const { t: tLayout } = useTranslation('super-admin-settings-layout');
  const navigate = useNavigate({ from: '/super-admin-settings/orgs/$id' });
  const { id } = useParams({
    from: '/_authenticated/super-admin-settings/orgs/$id',
  });
  const sortUsers = (next: Required<TableSort<OrgUsersSortField>>) =>
    void navigate({
      search: (previous) => ({
        ...previous,
        tab: 'users',
        usersSortBy: next.sortBy,
        usersSortOrder: next.sortOrder,
        usersPage: undefined,
      }),
    });
  const sortInvites = (next: Required<TableSort<InvitesSortField>>) =>
    void navigate({
      search: (previous) => ({
        ...previous,
        tab: 'users',
        invitesSortBy: next.sortBy,
        invitesSortOrder: next.sortOrder,
        invitesPage: undefined,
      }),
    });
  const invitesTotal = invitesPagination?.total ?? 0;
  const invitesLimit = invitesPagination?.limit ?? 10;
  const invitesTotalPages = Math.ceil(invitesTotal / invitesLimit);

  const handleTabChange = useCallback(
    (value: string) => {
      void navigate({
        to: '/super-admin-settings/orgs/$id',
        params: { id },
        search: {
          tab: value as
            | 'org'
            | 'users'
            | 'subscriptions'
            | 'models'
            | 'trials'
            | 'usage'
            | 'crawl-domains'
            | 'addons'
            | 'features'
            | 'sso',
        },
      });
    },
    [navigate, id],
  );

  return (
    <SuperAdminSettingsLayout
      breadcrumbs={[
        { label: tLayout('layout.orgs'), href: '/super-admin-settings/orgs' },
        { label: org.name },
      ]}
    >
      <Tabs
        value={initialTab}
        onValueChange={handleTabChange}
        className="w-full"
      >
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="org" data-testid="super-admin-org-details-tab">
              {t('tabs.org')}
            </TabsTrigger>
            <TabsTrigger value="users">{t('tabs.users')}</TabsTrigger>
            <TabsTrigger
              value="subscriptions"
              data-testid="org-subscriptions-tab"
            >
              {t('tabs.subscriptions')}
            </TabsTrigger>
            <TabsTrigger value="trials">{t('tabs.trials')}</TabsTrigger>
            <TabsTrigger value="models">{t('tabs.models')}</TabsTrigger>
            <TabsTrigger value="crawl-domains">
              {t('tabs.crawlDomains')}
            </TabsTrigger>
            <TabsTrigger value="addons">{t('tabs.addons')}</TabsTrigger>
            <TabsTrigger
              value="features"
              data-testid="super-admin-org-features-tab"
            >
              {t('tabs.features')}
            </TabsTrigger>
            <TabsTrigger value="usage" data-testid="super-admin-org-usage-tab">
              {t('tabs.usage')}
            </TabsTrigger>
            <TabsTrigger value="sso">{t('tabs.sso')}</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="org" className="mt-4">
          <OrgDetails org={org} />
        </TabsContent>
        <TabsContent value="users" className="mt-4">
          <div className="space-y-4">
            <SuperAdminInvitesSection
              orgId={org.id}
              invites={invites}
              total={invitesTotal}
              sort={invitesSort}
              onSort={sortInvites}
              searchSlot={
                <SuperAdminInvitesSearch
                  search={invitesSearch}
                  orgId={org.id}
                />
              }
              paginationSlot={
                <PaginationControls
                  className="mt-6"
                  currentPage={invitesCurrentPage}
                  totalPages={invitesTotalPages}
                  labels={paginationLabels}
                  renderLink={(page, children) => (
                    <Link
                      to="/super-admin-settings/orgs/$id"
                      params={{ id: org.id }}
                      search={(previous) => ({
                        ...previous,
                        tab: 'users',
                        invitesSearch,
                        invitesPage: page,
                      })}
                    >
                      {children}
                    </Link>
                  )}
                />
              }
            />
            <UsersTable
              users={users}
              orgId={org.id}
              pagination={usersPagination}
              search={usersSearch}
              currentPage={usersCurrentPage}
              sort={usersSort}
              onSort={sortUsers}
            />
          </div>
        </TabsContent>
        <TabsContent value="subscriptions" className="mt-4">
          <SubscriptionsTab
            orgId={org.id}
            subscription={subscription}
            subscriptionHistory={subscriptionHistory}
            activeSubscriptionCount={activeSubscriptionCount}
          />
        </TabsContent>
        <TabsContent value="trials" className="mt-4">
          {trial ? (
            <TrialSection trial={trial} orgId={org.id} />
          ) : (
            <NoTrialSection orgId={org.id} />
          )}
        </TabsContent>
        <TabsContent value="models" className="mt-4">
          <ModelsSection orgId={org.id} />
        </TabsContent>
        <TabsContent value="crawl-domains" className="mt-4">
          <CrawlDomainsSection orgId={org.id} />
        </TabsContent>
        <TabsContent value="addons" className="mt-4">
          <AddonsSection orgId={org.id} />
        </TabsContent>
        <TabsContent value="features" className="mt-4">
          <FeaturesSection orgId={org.id} />
        </TabsContent>
        <TabsContent value="usage" className="mt-4">
          <UsageTab orgId={org.id} />
        </TabsContent>
        <TabsContent value="sso" className="mt-4">
          <SsoSection orgId={org.id} />
        </TabsContent>
      </Tabs>
    </SuperAdminSettingsLayout>
  );
}
