import { Link, useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import SettingsLayout from '@/pages/admin-settings/admin-settings-layout';
import { usePaginationLabels } from '@/shared/hooks/usePaginationLabels';
import { HelpLink } from '@/shared/ui/help-link/HelpLink';
import { OnboardingTourTarget, TOUR_TARGET } from '@/widgets/onboarding';
import ExportMembersButton from './ExportMembersButton';
import InviteMenuButton from './InviteMenuButton';
import InvitesSection from './InvitesSection';
import InvitesSearch from './InvitesSearch';
import UsersSection from './UsersSection';
import UsersSearch from './UsersSearch';
import type { Invite } from '@/pages/admin-settings/users-settings/model/openapi';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import type {
  InvitesSortField,
  OrgUsersSortField,
  UserResponseDto,
  PaginationDto,
} from '@ayunis/api-client/schemas';
import type { TableSort } from '@/shared/lib/table-sort';

interface UsersSettingsPageProps {
  invites: Invite[];
  invitesPagination?: PaginationDto;
  invitesSearch?: string;
  invitesCurrentPage: number;
  users: UserResponseDto[];
  pagination?: PaginationDto;
  search?: string;
  currentPage: number;
  usersSort: TableSort<OrgUsersSortField>;
  invitesSort: TableSort<InvitesSortField>;
}

export default function UsersSettingsPage({
  invites,
  invitesPagination,
  invitesSearch,
  invitesCurrentPage,
  users,
  pagination,
  search,
  currentPage,
  usersSort,
  invitesSort,
}: Readonly<UsersSettingsPageProps>) {
  const paginationLabels = usePaginationLabels();
  const { t } = useTranslation('admin-settings-layout');
  const navigate = useNavigate({ from: '/admin-settings/users' });
  const total = pagination?.total ?? 0;
  const limit = pagination?.limit ?? 25;
  const totalPages = Math.ceil(total / limit);

  const invitesTotal = invitesPagination?.total ?? 0;
  const invitesLimit = invitesPagination?.limit ?? 10;
  const invitesTotalPages = Math.ceil(invitesTotal / invitesLimit);

  return (
    <SettingsLayout
      action={
        <div className="flex gap-2">
          <HelpLink path="settings/admin/users/" />
          <ExportMembersButton />
          <OnboardingTourTarget name={TOUR_TARGET.inviteUsers}>
            <InviteMenuButton />
          </OnboardingTourTarget>
        </div>
      }
      title={t('layout.users')}
    >
      <div className="space-y-4">
        {}
        {(invites.length > 0 || invitesSearch || invitesTotal > 0) && (
          <InvitesSection
            invites={invites}
            totalInvites={invitesTotal}
            sort={invitesSort}
            onSort={(next) =>
              void navigate({
                search: (previous) => ({
                  ...previous,
                  invitesSortBy: next.sortBy,
                  invitesSortOrder: next.sortOrder,
                  invitesPage: undefined,
                }),
              })
            }
            searchSlot={<InvitesSearch search={invitesSearch} />}
            paginationSlot={
              <PaginationControls
                className="mt-6"
                currentPage={invitesCurrentPage}
                totalPages={invitesTotalPages}
                labels={paginationLabels}
                renderLink={(page, children) => (
                  <Link
                    from="/admin-settings/users"
                    to="."
                    search={(previous) => ({
                      ...previous,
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
        )}
        <UsersSection
          users={users}
          total={total}
          sort={usersSort}
          onSort={(next) =>
            void navigate({
              search: (previous) => ({ ...previous, ...next, page: undefined }),
            })
          }
          searchSlot={<UsersSearch search={search} />}
          paginationSlot={
            <PaginationControls
              className="mt-6"
              currentPage={currentPage}
              totalPages={totalPages}
              labels={paginationLabels}
              renderLink={(page, children) => (
                <Link
                  to="/admin-settings/users"
                  search={{ ...usersSort, search: search || undefined, page }}
                >
                  {children}
                </Link>
              )}
            />
          }
        />
      </div>
    </SettingsLayout>
  );
}
