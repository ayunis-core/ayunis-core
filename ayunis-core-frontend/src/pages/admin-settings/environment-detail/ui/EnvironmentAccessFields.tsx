import { useTranslation } from 'react-i18next';
import type {
  EnvironmentAssignmentsDto,
  EnvironmentResponseDto,
  TeamResponseDto,
} from '@ayunis/api-client';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Checkbox } from '@ayunis/ui/components/checkbox';
import { Label } from '@ayunis/ui/components/label';
import { Switch } from '@ayunis/ui/components/switch';
import { useEnvironmentTeams } from '@/pages/admin-settings/environment-detail/api/useEnvironmentTeams';
import { useUpdateEnvironmentSettings } from '@/pages/admin-settings/environment-detail/api/useUpdateEnvironmentSettings';

interface TeamsProps {
  selected: string[];
  onChange: (teamIds: string[]) => void;
  disabled: boolean;
}

function TeamCheckboxes({
  teams,
  selected,
  onChange,
  disabled,
}: Readonly<TeamsProps & { teams: TeamResponseDto[] }>) {
  const toggle = (teamId: string, checked: boolean) =>
    onChange(
      checked ? [...selected, teamId] : selected.filter((id) => id !== teamId),
    );

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {teams.map((team) => (
        <div key={team.id} className="flex items-center gap-2">
          <Checkbox
            id={`environment-team-${team.id}`}
            checked={selected.includes(team.id)}
            onCheckedChange={(checked) => toggle(team.id, checked === true)}
            disabled={disabled}
            data-testid="environment-team-checkbox"
            data-team-name={team.name}
          />
          <Label htmlFor={`environment-team-${team.id}`}>{team.name}</Label>
        </div>
      ))}
    </div>
  );
}

function TeamsSection(props: Readonly<TeamsProps>) {
  const { t } = useTranslation('admin-settings-environments');
  const { teams, isLoading, isError } = useEnvironmentTeams();

  if (isLoading) return null;
  if (isError) {
    return (
      <p className="text-sm text-destructive">{t('detail.teamsLoadError')}</p>
    );
  }
  if (teams.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{t('detail.noTeams')}</p>
    );
  }
  return <TeamCheckboxes teams={teams} {...props} />;
}

export function EnvironmentAccessFields({
  environment,
}: Readonly<{ environment: EnvironmentResponseDto }>) {
  const { t } = useTranslation('admin-settings-environments');
  const { updateSettings, pending, isUpdating } = useUpdateEnvironmentSettings(
    environment.id,
  );
  const assignments = pending?.assignments ?? environment.assignments;
  const save = (change: Partial<EnvironmentAssignmentsDto>) =>
    updateSettings({ assignments: { ...assignments, ...change } });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('detail.access')}</CardTitle>
        <CardDescription>{t('detail.accessDescription')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <Label htmlFor="environment-organization">
              {t('detail.organizationLabel')}
            </Label>
            <p className="text-sm text-muted-foreground">
              {t('detail.organizationDescription')}
            </p>
          </div>
          <Switch
            id="environment-organization"
            checked={assignments.organization}
            onCheckedChange={(organization) => save({ organization })}
            disabled={isUpdating}
            data-testid="environment-organization-switch"
          />
        </div>
        <div className="space-y-3">
          <Label>{t('detail.teamsLabel')}</Label>
          <TeamsSection
            selected={assignments.teamIds}
            onChange={(teamIds) => save({ teamIds })}
            disabled={isUpdating}
          />
        </div>
      </CardContent>
    </Card>
  );
}
