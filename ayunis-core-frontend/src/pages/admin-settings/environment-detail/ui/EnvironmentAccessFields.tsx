import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { TeamResponseDto } from '@ayunis/api-client';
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
import type { EnvironmentFormFields } from '@/pages/admin-settings/environment-detail/model/types';

function TeamCheckboxes({
  teams,
  selected,
  onChange,
}: Readonly<{
  teams: TeamResponseDto[];
  selected: string[];
  onChange: (teamIds: string[]) => void;
}>) {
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
            data-testid="environment-team-checkbox"
            data-team-name={team.name}
          />
          <Label htmlFor={`environment-team-${team.id}`}>{team.name}</Label>
        </div>
      ))}
    </div>
  );
}

function TeamsSection({
  form,
}: Readonly<{ form: UseFormReturn<EnvironmentFormFields> }>) {
  const { t } = useTranslation('admin-settings-environments');
  const { teams, isLoading, isError } = useEnvironmentTeams();
  const selected = form.watch('teamIds');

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
  return (
    <TeamCheckboxes
      teams={teams}
      selected={selected}
      onChange={(teamIds) =>
        form.setValue('teamIds', teamIds, { shouldDirty: true })
      }
    />
  );
}

export function EnvironmentAccessFields({
  form,
}: Readonly<{ form: UseFormReturn<EnvironmentFormFields> }>) {
  const { t } = useTranslation('admin-settings-environments');
  const organization = form.watch('organization');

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
            checked={organization}
            onCheckedChange={(checked) =>
              form.setValue('organization', checked, { shouldDirty: true })
            }
            data-testid="environment-organization-switch"
          />
        </div>
        <div className="space-y-3">
          <Label>{t('detail.teamsLabel')}</Label>
          <TeamsSection form={form} />
        </div>
      </CardContent>
    </Card>
  );
}
