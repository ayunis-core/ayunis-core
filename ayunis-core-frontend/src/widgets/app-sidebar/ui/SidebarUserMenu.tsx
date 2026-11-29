import { LogOut, Settings2, User2 } from 'lucide-react';
import { Link, useLocation } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Avatar, AvatarFallback } from '@ayunis/ui/components/avatar';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { MeResponseDtoSystemRole } from '@ayunis/api-client/schemas';
import {
  allowedSettingsSections,
  useAuthorization,
} from '@/features/permissions';
import { useMe } from '@/widgets/app-sidebar/api/useMe';
import { useLogout } from '@/widgets/app-sidebar/api/useLogout';
import { getNavigationSection } from '@/widgets/app-sidebar/lib/navigation-section';

function initialsOf(name: string | undefined): string {
  if (!name) return '';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

/** The account menu at the bottom of the rail, opened from the avatar. */
export function SidebarUserMenu() {
  const { t } = useTranslation('common');
  const { user } = useMe();
  const authorization = useAuthorization();
  // Admins, managers granted a settings-relevant permission (e.g. team
  // management) and team admins get the settings entry point.
  const canOpenSettings = allowedSettingsSections(authorization).length > 0;
  const { logout } = useLogout();
  const { pathname } = useLocation();
  // The settings areas are reached through this menu, so the avatar marks
  // them as the current place.
  const isInSettings = getNavigationSection(pathname) === 'settings';

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant={isInSettings ? 'secondary' : 'ghost'}
              size="icon"
              aria-label={t('sidebar.accountMenu')}
              aria-current={isInSettings ? 'page' : undefined}
              data-testid="menu"
            >
              <Avatar>
                <AvatarFallback>
                  {initialsOf(user?.name) || <User2 />}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="right">{user?.name}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        className="min-w-56 rounded-lg"
        side="right"
        align="end"
        sideOffset={8}
      >
        <DropdownMenuItem asChild>
          <Link to="/settings/general">
            <User2 />
            {t('sidebar.accountSettings')}
          </Link>
        </DropdownMenuItem>
        {canOpenSettings && (
          <DropdownMenuItem asChild>
            <Link to="/admin-settings">
              <Settings2 />
              {t('sidebar.adminSettings')}
            </Link>
          </DropdownMenuItem>
        )}
        {user?.systemRole === MeResponseDtoSystemRole.super_admin && (
          <DropdownMenuItem asChild>
            <Link to="/super-admin-settings">
              <Settings2 />
              {t('sidebar.superAdminSettings')}
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={logout}>
          <LogOut />
          {t('sidebar.signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
