import { useTranslation } from 'react-i18next';
import { Link } from '@tanstack/react-router';
import { Pencil, Trash2, ChevronRight, Users } from 'lucide-react';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
  ItemDescription,
} from '@ayunis/ui/components/item';
import { useDeleteTeam } from '@/pages/admin-settings/teams-settings/api/useDeleteTeam';
import type { Team } from '@/pages/admin-settings/teams-settings/model/types';
import { PermissionGate, TeamPermissionGate } from '@/features/permissions';

interface TeamsListProps {
  teams: Team[];
  onEditTeam: (team: Team) => void;
}

export function TeamsList({ teams, onEditTeam }: Readonly<TeamsListProps>) {
  const { t } = useTranslation('admin-settings-teams');
  const { t: tCommon } = useTranslation('common');
  const { deleteTeam, isDeleting } = useDeleteTeam();

  return (
    <div className="space-y-3">
      {teams.map((team) => (
        <Item key={team.id} variant="outline">
          <Link
            to="/admin-settings/teams/$id"
            params={{ id: team.id }}
            className="flex-1 cursor-pointer"
          >
            <ItemContent>
              <ItemTitle>
                {team.name}
                {team.memberCount !== undefined && (
                  <Badge variant="secondary">
                    <Users />
                    {t('teams.list.memberCount', {
                      count: team.memberCount,
                    })}
                  </Badge>
                )}
              </ItemTitle>
              <ItemDescription>
                {t('teams.list.createdAt', {
                  date: new Date(team.createdAt).toLocaleDateString(),
                })}
              </ItemDescription>
            </ItemContent>
          </Link>
          <ItemActions>
            <TeamPermissionGate teamId={team.id} permission="manage_teams">
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditTeam(team);
                }}
                aria-label={tCommon('common.itemActions.edit', {
                  name: team.name,
                })}
                data-testid={`teams-edit-${team.id}`}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            </TeamPermissionGate>
            <PermissionGate permission="manage_teams">
              <Button
                variant="destructive-ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteTeam(team.id);
                }}
                disabled={isDeleting}
                aria-label={tCommon('common.itemActions.delete', {
                  name: team.name,
                })}
                data-testid={`teams-delete-${team.id}`}
              >
                <Trash2 />
              </Button>
            </PermissionGate>
            <Link
              to="/admin-settings/teams/$id"
              params={{ id: team.id }}
              className="flex items-center"
              tabIndex={-1}
              aria-hidden
            >
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          </ItemActions>
        </Item>
      ))}
    </div>
  );
}
