import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ayunis/ui/components/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import { Button } from '@ayunis/ui/components/button';
import {
  MoreHorizontal,
  Edit,
  Trash2,
  UserCheck,
  Mail,
  ShieldOff,
  LockOpen,
} from 'lucide-react';
import TooltipIf from '@/widgets/tooltip-if/ui/TooltipIf';
import { useUserRoleUpdate } from '@/pages/admin-settings/users-settings/api/useUserRoleUpdate';
import { useUserDelete } from '@/pages/admin-settings/users-settings/api/useUserDelete';
import { useTriggerPasswordReset } from '@/pages/admin-settings/users-settings/api/useTriggerPasswordReset';
import { useResetUserMfa } from '@/pages/admin-settings/users-settings/api/useResetUserMfa';
import { useMe } from '@/widgets/app-sidebar/api/useMe';
import EditUserDialog from './EditUserDialog';
import { useState, type ReactNode } from 'react';
import type {
  User,
  UserRole,
} from '@/pages/admin-settings/users-settings/model/openapi';
import type {
  OrgUsersSortField,
  UserResponseDto,
} from '@ayunis/api-client/schemas';
import type { TableSort } from '@/shared/lib/table-sort';
import { SortableTableHead } from '@/shared/ui/sortable-table-head';
import { useConfirmation } from '@/widgets/confirmation-modal';
import { useTranslation } from 'react-i18next';
import { useAdminUnlockUserAccount } from '@/pages/admin-settings/users-settings/api/useAdminUnlockUserAccount';
import { canViewUserLockStatus } from '@/pages/admin-settings/users-settings/lib/canViewUserLockStatus';
import { UserLockStatus } from '@/widgets/user-lock-status';

const ROLE_OPTIONS: UserRole[] = ['user', 'manager', 'admin'];

interface UsersSectionProps {
  users: User[];
  total: number;
  sort: TableSort<OrgUsersSortField>;
  onSort: (next: Required<TableSort<OrgUsersSortField>>) => void;
  searchSlot?: ReactNode;
  paginationSlot?: ReactNode;
}

export default function UsersSection({
  users,
  total,
  sort,
  onSort,
  searchSlot,
  paginationSlot,
}: Readonly<UsersSectionProps>) {
  const { t } = useTranslation('admin-settings-users');
  const { t: tCommon } = useTranslation('common');
  const { t: tAccountLock } = useTranslation('common', {
    keyPrefix: 'accountLock',
  });
  const [loadingUserId, setLoadingUserId] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const { user: currentUser } = useMe();
  const canViewLockStatus = canViewUserLockStatus(currentUser);
  const { updateUserRole, isLoading: isUpdatingRole } = useUserRoleUpdate({
    onSuccessCallback: () => setLoadingUserId(null),
  });
  const { deleteUser, isLoading: isDeletingUser } = useUserDelete({
    onSuccessCallback: () => setLoadingUserId(null),
  });
  const { triggerPasswordReset, isLoading: isTriggeringReset } =
    useTriggerPasswordReset({
      onSuccessCallback: () => setLoadingUserId(null),
    });
  const { resetUserMfa, isLoading: isResettingMfa } = useResetUserMfa({
    onSuccessCallback: () => setLoadingUserId(null),
  });
  const unlockUserAccount = useAdminUnlockUserAccount();
  const { confirm } = useConfirmation();

  const roleLabels: Record<UserRole, string> = {
    admin: t('users.admin'),
    manager: t('users.manager'),
    user: t('users.user'),
  };

  const handleRoleChange = (user: User, newRole: UserRole) => {
    if (user.role === newRole) {
      return;
    }
    confirm({
      title: t('confirmations.changeUserRoleTitle'),
      description: t('confirmations.changeUserRoleDescription', {
        name: user.name,
        role: roleLabels[newRole],
      }),
      confirmText: t('confirmations.changeRoleText'),
      cancelText: t('confirmations.cancelText'),
      variant: 'default',
      onConfirm: () => {
        setLoadingUserId(user.id);
        updateUserRole({
          id: user.id,
          role: newRole,
        });
      },
    });
  };

  const handleDeleteUser = (user: UserResponseDto) => {
    confirm({
      title: t('confirmations.deleteUserTitle'),
      description: t('confirmations.deleteUserDescription', {
        name: user.name,
      }),
      confirmText: t('confirmations.deleteText'),
      cancelText: t('confirmations.cancelText'),
      variant: 'destructive',
      onConfirm: () => {
        setLoadingUserId(user.id);
        deleteUser(user.id);
      },
    });
  };

  const handleTriggerPasswordReset = (user: UserResponseDto) => {
    confirm({
      title: t('confirmPasswordReset.title'),
      description: t('confirmPasswordReset.description', {
        name: user.name,
        email: user.email,
      }),
      confirmText: t('confirmPasswordReset.confirmText'),
      cancelText: t('confirmPasswordReset.cancelText'),
      variant: 'default',
      onConfirm: () => {
        setLoadingUserId(user.id);
        triggerPasswordReset(user.id);
      },
    });
  };

  const handleResetMfa = (user: UserResponseDto) => {
    confirm({
      title: t('resetMfa.confirmTitle'),
      description: t('resetMfa.confirmDescription', {
        name: user.name,
      }),
      confirmText: t('resetMfa.confirmText'),
      cancelText: t('confirmations.cancelText'),
      variant: 'destructive',
      onConfirm: () => {
        setLoadingUserId(user.id);
        resetUserMfa(user.id);
      },
    });
  };

  const handleUnlockUserAccount = (user: UserResponseDto) => {
    confirm({
      title: tAccountLock('unlock.confirmTitle'),
      description: tAccountLock('unlock.confirmDescription', {
        name: user.name,
      }),
      confirmText: tAccountLock('unlock.confirmText'),
      cancelText: tAccountLock('unlock.cancelText'),
      variant: 'default',
      onConfirm: () => {
        setLoadingUserId(user.id);
        unlockUserAccount.mutate(
          { userId: user.id },
          { onSettled: () => setLoadingUserId(null) },
        );
      },
    });
  };

  const isUserLoading = (userId: string) => {
    return (
      loadingUserId === userId &&
      (isUpdatingRole ||
        isDeletingUser ||
        isTriggeringReset ||
        isResettingMfa ||
        unlockUserAccount.isPending)
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {t('users.users')}
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            {t('users.total', { count: total })}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {searchSlot && <div className="mb-4">{searchSlot}</div>}
        <Table>
          <TableHeader>
            <TableRow>
              <SortableTableHead
                field="name"
                sort={sort}
                onSort={onSort}
                data-testid="admin-users-sort-name"
              >
                {t('users.name')}
              </SortableTableHead>
              <SortableTableHead
                field="email"
                sort={sort}
                onSort={onSort}
                data-testid="admin-users-sort-email"
              >
                {t('users.email')}
              </SortableTableHead>
              <SortableTableHead
                field="role"
                sort={sort}
                onSort={onSort}
                data-testid="admin-users-sort-role"
              >
                {t('users.role')}
              </SortableTableHead>
              {canViewLockStatus && <TableHead>{t('users.teams')}</TableHead>}
              {canViewLockStatus && <TableHead>{t('users.status')}</TableHead>}
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id} data-testid={`admin-user-row-${user.id}`}>
                <TableCell
                  className="font-medium max-w-40 truncate"
                  title={user.name}
                >
                  {user.name}
                </TableCell>
                <TableCell className="max-w-48 truncate" title={user.email}>
                  {user.email}
                </TableCell>
                <TableCell>{roleLabels[user.role]}</TableCell>
                {canViewLockStatus && (
                  <TableCell
                    className="max-w-48 whitespace-normal"
                    data-testid={`user-teams-${user.id}`}
                  >
                    {user.teams?.map((team) => team.name).join(', ')}
                  </TableCell>
                )}
                {canViewLockStatus && (
                  <TableCell>
                    <UserLockStatus isLocked={user.isLocked} />
                  </TableCell>
                )}
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        className="h-8 w-8 p-0"
                        disabled={isUserLoading(user.id)}
                        aria-label={tCommon('common.itemActions.more', {
                          name: user.name,
                        })}
                        data-testid="admin-user-actions"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <TooltipIf
                        condition={user.id === currentUser?.id}
                        tooltip={t('users.editSelfTooltip')}
                      >
                        <DropdownMenuItem
                          onClick={() => setEditingUser(user)}
                          disabled={
                            isUserLoading(user.id) ||
                            user.id === currentUser?.id
                          }
                        >
                          <Edit />
                          {t('users.edit')}
                        </DropdownMenuItem>
                      </TooltipIf>
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger
                          disabled={isUserLoading(user.id)}
                        >
                          <UserCheck />
                          {t('users.changeRoleLabel')}
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent>
                          <DropdownMenuRadioGroup
                            value={user.role}
                            onValueChange={(value) =>
                              handleRoleChange(user, value as UserRole)
                            }
                          >
                            {ROLE_OPTIONS.map((role) => (
                              <DropdownMenuRadioItem
                                key={role}
                                value={role}
                                disabled={isUserLoading(user.id)}
                              >
                                {roleLabels[role]}
                              </DropdownMenuRadioItem>
                            ))}
                          </DropdownMenuRadioGroup>
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuItem
                        onClick={() => handleTriggerPasswordReset(user)}
                        disabled={isUserLoading(user.id)}
                      >
                        <Mail />
                        {t('users.sendPasswordReset')}
                      </DropdownMenuItem>
                      {canViewLockStatus &&
                        user.isLocked &&
                        user.id !== currentUser?.id && (
                          <DropdownMenuItem
                            onClick={() => handleUnlockUserAccount(user)}
                            disabled={isUserLoading(user.id)}
                            data-testid="user-unlock-account"
                          >
                            <LockOpen />
                            {tAccountLock('unlock.menuItem')}
                          </DropdownMenuItem>
                        )}
                      <TooltipIf
                        condition={user.email === currentUser?.email}
                        tooltip={t('resetMfa.selfTooltip')}
                      >
                        <DropdownMenuItem
                          onClick={() => handleResetMfa(user)}
                          disabled={
                            isUserLoading(user.id) ||
                            user.email === currentUser?.email
                          }
                        >
                          <ShieldOff />
                          {t('resetMfa.menuItem')}
                        </DropdownMenuItem>
                      </TooltipIf>
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => handleDeleteUser(user)}
                        disabled={isUserLoading(user.id)}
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
        {paginationSlot}
      </CardContent>
      <EditUserDialog user={editingUser} onClose={() => setEditingUser(null)} />
    </Card>
  );
}
