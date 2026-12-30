import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import { AlertCircle } from 'lucide-react';
import { IntegrationsList } from './integrations-list';
import { EditIntegrationDialog } from './edit-integration-dialog';
import { DeleteConfirmationDialog } from './delete-confirmation-dialog';
import { useMcpIntegrationsQueries } from '@/pages/admin-settings/integrations-settings/api/useMcpIntegrationsQueries';
import type { McpIntegration } from '@/pages/admin-settings/integrations-settings/model/types';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
} from '@ayunis/ui/components/item';

export function McpIntegrationsTab({
  page,
  integrationId,
}: Readonly<{ page: number; integrationId?: string }>) {
  const { t } = useTranslation('admin-settings-integrations');

  const [editIntegration, setEditIntegration] = useState<McpIntegration | null>(
    null,
  );
  const [deleteIntegration, setDeleteIntegration] =
    useState<McpIntegration | null>(null);
  const navigate = useNavigate({ from: '/admin-settings/integrations/' });

  const {
    integrations,
    isLoadingIntegrations,
    integrationsError,
    refetchIntegrations,
  } = useMcpIntegrationsQueries();

  const showSavedIntegration = (saved: McpIntegration) => {
    void navigate({ search: { tab: 'mcp', integration: saved.id } });
  };

  if (isLoadingIntegrations) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Item key={i}>
            <ItemContent>
              <ItemTitle>
                <Skeleton className="h-4 w-24" />
              </ItemTitle>
            </ItemContent>
            <ItemActions>
              <Skeleton className="h-4 w-4" />
            </ItemActions>
          </Item>
        ))}
      </div>
    );
  }

  if (integrationsError) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <AlertCircle className="mx-auto mb-4 h-16 w-16 text-red-600" />
          <h2 className="mb-2 text-2xl font-bold">
            {t('integrations.page.errorLoadingTitle')}
          </h2>
          <p className="mb-4 text-muted-foreground">
            {(integrationsError as { message?: string }).message ??
              t('integrations.page.errorLoadingMessage')}
          </p>
          <Button onClick={() => void refetchIntegrations()}>
            {t('integrations.page.retry')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <IntegrationsList
        integrations={integrations}
        page={page}
        integrationId={integrationId}
        onEdit={setEditIntegration}
        onDelete={setDeleteIntegration}
      />

      <EditIntegrationDialog
        integration={editIntegration}
        open={!!editIntegration}
        onOpenChange={(open) => !open && setEditIntegration(null)}
        onSaved={showSavedIntegration}
      />

      <DeleteConfirmationDialog
        integration={deleteIntegration}
        open={!!deleteIntegration}
        onOpenChange={(open) => !open && setDeleteIntegration(null)}
      />
    </div>
  );
}
