import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Server } from 'lucide-react';
import type { EnvironmentResponseDto } from '@ayunis/api-client';
import { Button } from '@ayunis/ui/components/button';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@ayunis/ui/components/item';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import { EmptyState } from '@/widgets/empty-state';
import { formatDateTime } from '@/shared/lib/format-date';
import { useEnvironments } from '@/pages/admin-settings/integrations-settings/api/useEnvironments';

function useAccessLabel() {
  const { t } = useTranslation('admin-settings-environments');
  return ({ assignments }: EnvironmentResponseDto): string => {
    if (assignments.organization) return t('list.accessOrganization');
    if (assignments.teamIds.length > 0) {
      return t('list.accessTeams', { count: assignments.teamIds.length });
    }
    return t('list.accessNone');
  };
}

function useStatusLabel() {
  const { t } = useTranslation('admin-settings-environments');
  return ({ online, lastSeenAt }: EnvironmentResponseDto): string => {
    if (online) return t('list.online');
    if (lastSeenAt) {
      return t('list.offline', { date: formatDateTime(lastSeenAt) });
    }
    return t('list.neverConnected');
  };
}

function EnvironmentRow({
  environment,
}: Readonly<{ environment: EnvironmentResponseDto }>) {
  const accessLabel = useAccessLabel();
  const statusLabel = useStatusLabel();

  return (
    <Item variant="outline" asChild>
      <Link
        to="/admin-settings/integrations/environments/$id"
        params={{ id: environment.id }}
        data-testid="environment-row"
      >
        <ItemMedia variant="icon">
          <Server />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{environment.name}</ItemTitle>
          <ItemDescription>
            {[statusLabel(environment), accessLabel(environment)].join(' · ')}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <ChevronRight className="h-4 w-4" />
        </ItemActions>
      </Link>
    </Item>
  );
}

export function RemoteEnvironmentsTab() {
  const { t } = useTranslation('admin-settings-environments');
  const { environments, isLoading, isError, refetch } = useEnvironments();

  if (isLoading) {
    return <Skeleton className="h-16 w-full" />;
  }
  if (isError) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <p className="text-muted-foreground">{t('list.loadError')}</p>
        <Button variant="outline" onClick={() => void refetch()}>
          {t('list.retry')}
        </Button>
      </div>
    );
  }
  if (environments.length === 0) {
    return (
      <EmptyState
        icon={Server}
        title={t('list.emptyTitle')}
        description={t('list.emptyDescription')}
        testId="environments-empty"
      />
    );
  }
  return (
    <div className="space-y-2" data-testid="environments-list">
      {environments.map((environment) => (
        <EnvironmentRow key={environment.id} environment={environment} />
      ))}
    </div>
  );
}
