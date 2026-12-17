import type { ReactNode } from 'react';
import { TableCell, TableHead, TableRow } from '@ayunis/ui/components/table';
import { TableBody } from '@ayunis/ui/components/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import { Button } from '@ayunis/ui/components/button';
import { MoreHorizontal, RefreshCw, Trash2 } from 'lucide-react';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Table, TableHeader } from '@ayunis/ui/components/table';
import { useInviteDelete } from '@/pages/admin-settings/users-settings/api/useInviteDelete';
import { useDeleteAllInvites } from '@/pages/admin-settings/users-settings/api/useDeleteAllInvites';
import { useInviteResend } from '@/pages/admin-settings/users-settings/api/useInviteResend';
import { useResendExpiredInvites } from '@/pages/admin-settings/users-settings/api/useResendExpiredInvites';
import type { Invite } from '@/pages/admin-settings/users-settings/model/openapi';
import type {
  InviteResponseDtoRole,
  InvitesSortField,
} from '@ayunis/api-client';
import type { TableSort } from '@/shared/lib/table-sort';
import { SortableTableHead } from '@/shared/ui/sortable-table-head';
import { InviteStatusBadge } from '@/shared/ui/invite-status-badge';
import { useConfirmation } from '@/widgets/confirmation-modal';
import { useTranslation } from 'react-i18next';

interface InvitesSectionProps {
  invites: Invite[];
  totalInvites: number;
  sort: TableSort<InvitesSortField>;
  onSort: (next: Required<TableSort<InvitesSortField>>) => void;
  searchSlot?: ReactNode;
  paginationSlot?: ReactNode;
}

export default function InvitesSection({
  invites,
  totalInvites,
  sort,
  onSort,
  searchSlot,
  paginationSlot,
}: Readonly<InvitesSectionProps>) {
  const { t } = useTranslation('admin-settings-users');
  const { t: tCommon } = useTranslation('common');
  const { deleteInvite, isLoading: isDeletingInvite } = useInviteDelete();
  const { deleteAllInvites, isDeleting } = useDeleteAllInvites();
  const { resendInvite, isResending } = useInviteResend();
  const { resendExpiredInvites, isResendingExpired } =
    useResendExpiredInvites();
  const { confirm } = useConfirmation();

  const roleLabels: Record<InviteResponseDtoRole, string> = {
    admin: t('users.admin'),
    manager: t('users.manager'),
    user: t('users.user'),
  };

  const handleDeleteInvite = (invite: Invite) => {
    confirm({
      title: t('confirmations.deleteInviteTitle'),
      description: t('confirmations.deleteInviteDescription', {
        email: invite.email,
      }),
      confirmText: t('confirmations.deleteText'),
      cancelText: t('confirmations.cancelText'),
      variant: 'destructive',
      onConfirm: () => deleteInvite({ id: invite.id }),
    });
  };

  const handleResendInvite = (invite: Invite) => {
    confirm({
      title: t('confirmations.resendInviteTitle'),
      description: t('confirmations.resendInviteDescription', {
        email: invite.email,
      }),
      confirmText: t('confirmations.resendText'),
      cancelText: t('confirmations.cancelText'),
      onConfirm: () => resendInvite(invite.id),
    });
  };

  const handleResendExpiredInvites = () => {
    confirm({
      title: t('confirmations.resendExpiredInvitesTitle'),
      description: t('confirmations.resendExpiredInvitesDescription'),
      confirmText: t('confirmations.resendText'),
      cancelText: t('confirmations.cancelText'),
      onConfirm: resendExpiredInvites,
    });
  };

  const handleDeleteAllInvites = () => {
    confirm({
      title: t('confirmations.deleteAllInvitesTitle'),
      description: t('confirmations.deleteAllInvitesDescription', {
        count: totalInvites,
      }),
      confirmText: t('confirmations.deleteText'),
      cancelText: t('confirmations.cancelText'),
      variant: 'destructive',
      onConfirm: () => deleteAllInvites(),
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('users.invites')}</CardTitle>
        <CardAction className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleResendExpiredInvites}
            disabled={isResendingExpired || totalInvites === 0}
            data-testid="admin-invites-resend-expired"
          >
            <RefreshCw />
            {t('users.resendExpired')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDeleteAllInvites}
            disabled={isDeleting || isDeletingInvite || totalInvites === 0}
          >
            <Trash2 />
            {t('users.deleteAll')}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {searchSlot && <div className="mb-4">{searchSlot}</div>}
        {invites.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">
            {t('users.noInvitesFound')}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTableHead
                  field="email"
                  sort={sort}
                  onSort={onSort}
                  data-testid="admin-invites-sort-email"
                >
                  {t('users.email')}
                </SortableTableHead>
                <SortableTableHead
                  field="role"
                  sort={sort}
                  onSort={onSort}
                  data-testid="admin-invites-sort-role"
                >
                  {t('users.role')}
                </SortableTableHead>
                <TableHead>{t('users.teams')}</TableHead>
                <TableHead>{t('users.status')}</TableHead>
                <SortableTableHead
                  field="createdAt"
                  sort={sort}
                  onSort={onSort}
                  data-testid="admin-invites-sort-createdAt"
                >
                  {t('users.sentDate')}
                </SortableTableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invites.map((invite) => (
                <TableRow key={invite.id} data-testid="admin-invite-row">
                  <TableCell
                    className="font-medium max-w-48 truncate"
                    title={invite.email}
                  >
                    {invite.email}
                  </TableCell>
                  <TableCell>{roleLabels[invite.role]}</TableCell>
                  <TableCell
                    className="max-w-56 whitespace-normal"
                    data-testid={`invite-teams-${invite.id}`}
                  >
                    {invite.teams?.map((team) => team.name).join(', ')}
                  </TableCell>
                  <TableCell>
                    <InviteStatusBadge status={invite.status} />
                  </TableCell>
                  <TableCell>
                    {new Date(invite.sentDate).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          className="h-8 w-8 p-0"
                          aria-label={tCommon('common.itemActions.more', {
                            name: invite.email,
                          })}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {invite.status === 'expired' && (
                          <DropdownMenuItem
                            onClick={() => handleResendInvite(invite)}
                            disabled={isResending}
                          >
                            <RefreshCw />
                            {t('users.resend')}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => handleDeleteInvite(invite)}
                          disabled={isDeletingInvite}
                        >
                          <Trash2 />
                          {t('users.delete')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {paginationSlot}
      </CardContent>
    </Card>
  );
}
