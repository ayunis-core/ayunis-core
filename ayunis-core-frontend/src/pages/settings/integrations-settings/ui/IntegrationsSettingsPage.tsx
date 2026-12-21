import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Plug } from 'lucide-react';
import { SettingsLayout } from '@/pages/settings/settings-layout';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import { Button } from '@ayunis/ui/components/button';
import { Badge } from '@ayunis/ui/components/badge';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@ayunis/ui/components/item';
import { UserConfigDialog } from '@/widgets/mcp-user-config';
import { AlwaysAllowedToolsCard } from './AlwaysAllowedToolsCard';
import type { McpIntegrationResponseDto } from '@ayunis/api-client/schemas';
import { useUserIntegrations } from '@/pages/settings/integrations-settings/api/useUserIntegrations';
import {
  useAuthorizeMcpOAuth,
  useDisconnectMcpOAuth,
} from '@/pages/settings/integrations-settings/api/useMcpOAuth';
import {
  canDisconnectOAuth,
  resolveIntegrationOAuthAction,
} from '@/pages/settings/integrations-settings/lib/resolve-integration-oauth-action';
import { usePaginationLabels } from '@/shared/hooks/usePaginationLabels';
import { paginateItems } from '@/shared/lib/paginate-items';

const INTEGRATIONS_PAGE_SIZE = 10;

export default function IntegrationsSettingsPage({
  page,
}: Readonly<{ page: number }>) {
  const { t } = useTranslation('settings');
  const { integrations, isLoading, isError, refetch } = useUserIntegrations();
  const [activeIntegration, setActiveIntegration] =
    useState<McpIntegrationResponseDto | null>(null);
  const authorizeOAuth = useAuthorizeMcpOAuth();
  const disconnectOAuth = useDisconnectMcpOAuth();

  const connect = (integration: McpIntegrationResponseDto) => {
    const action = resolveIntegrationOAuthAction(integration);
    if (action === 'configure' || action === 'configureThenConnect') {
      setActiveIntegration(integration);
      return;
    }
    authorizeOAuth.mutate(integration.id);
  };

  const continueAfterUserConfig = () => {
    if (
      activeIntegration &&
      resolveIntegrationOAuthAction(activeIntegration) ===
        'configureThenConnect'
    ) {
      authorizeOAuth.mutate(activeIntegration.id);
    }
  };

  return (
    <SettingsLayout title={t('layout.integrations')}>
      <div className="space-y-4">
        <IntegrationsContent
          isLoading={isLoading}
          isError={isError}
          integrations={integrations}
          page={page}
          onRetry={() => void refetch()}
          onAuthorize={connect}
          onDisconnect={(integration) => disconnectOAuth.mutate(integration.id)}
          isOAuthPending={authorizeOAuth.isPending || disconnectOAuth.isPending}
        />
        <AlwaysAllowedToolsCard />
      </div>

      <UserConfigDialog
        integration={activeIntegration}
        open={!!activeIntegration}
        onOpenChange={(open) => !open && setActiveIntegration(null)}
        onSaved={continueAfterUserConfig}
      />
    </SettingsLayout>
  );
}

function IntegrationsContent({
  isLoading,
  isError,
  integrations,
  page,
  onRetry,
  onAuthorize,
  onDisconnect,
  isOAuthPending,
}: Readonly<{
  isLoading: boolean;
  isError: boolean;
  integrations: McpIntegrationResponseDto[];
  page: number;
  onRetry: () => void;
  onAuthorize: (integration: McpIntegrationResponseDto) => void;
  onDisconnect: (integration: McpIntegrationResponseDto) => void;
  isOAuthPending: boolean;
}>) {
  const { t } = useTranslation('settings');

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <p className="text-muted-foreground">
          {t('integrations.failedToLoad')}
        </p>
        <Button onClick={onRetry}>{t('integrations.retry')}</Button>
      </div>
    );
  }

  if (integrations.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <Plug className="h-10 w-10 text-muted-foreground" />
        <p className="text-muted-foreground">{t('integrations.empty')}</p>
      </div>
    );
  }

  return (
    <PaginatedIntegrations
      integrations={integrations}
      page={page}
      onAuthorize={onAuthorize}
      onDisconnect={onDisconnect}
      isOAuthPending={isOAuthPending}
    />
  );
}

// Mounted only once data has loaded, so the empty list during loading can't reset the page.
function PaginatedIntegrations({
  integrations,
  page,
  onAuthorize,
  onDisconnect,
  isOAuthPending,
}: Readonly<{
  integrations: McpIntegrationResponseDto[];
  page: number;
  onAuthorize: (integration: McpIntegrationResponseDto) => void;
  onDisconnect: (integration: McpIntegrationResponseDto) => void;
  isOAuthPending: boolean;
}>) {
  const paginationLabels = usePaginationLabels();
  const navigate = useNavigate({ from: '/settings/integrations' });
  const { pageItems, currentPage, totalPages } = paginateItems(
    integrations,
    page,
    INTEGRATIONS_PAGE_SIZE,
  );

  useEffect(() => {
    if (currentPage !== page) {
      void navigate({ search: { page: currentPage }, replace: true });
    }
  }, [currentPage, page, navigate]);

  return (
    <div className="space-y-3">
      {pageItems.map((integration) => (
        <IntegrationRow
          key={integration.id}
          integration={integration}
          onAuthorize={onAuthorize}
          onDisconnect={onDisconnect}
          isOAuthPending={isOAuthPending}
        />
      ))}
      <PaginationControls
        className="mt-6"
        currentPage={currentPage}
        totalPages={totalPages}
        labels={paginationLabels}
        renderLink={(page, children) => (
          <Link to="/settings/integrations" search={{ page }}>
            {children}
          </Link>
        )}
      />
    </div>
  );
}

function IntegrationRow({
  integration,
  onAuthorize,
  onDisconnect,
  isOAuthPending,
}: Readonly<{
  integration: McpIntegrationResponseDto;
  onAuthorize: (integration: McpIntegrationResponseDto) => void;
  onDisconnect: (integration: McpIntegrationResponseDto) => void;
  isOAuthPending: boolean;
}>) {
  const { t } = useTranslation('settings');
  const status = resolveStatus(integration);
  const oauthAction = resolveIntegrationOAuthAction(integration);
  const usesOAuth = oauthAction !== 'configure';
  const oauthActionKey =
    oauthAction === 'reconnect'
      ? 'integrations.oauth.reconnect'
      : 'integrations.oauth.connect';
  const actionLabel = usesOAuth
    ? t(oauthActionKey)
    : t(`integrations.action.${status.key}`);

  return (
    <Item variant="outline">
      <ItemContent>
        <ItemTitle>{integration.name}</ItemTitle>
        {integration.userConnectionFailure && (
          <ItemDescription
            data-testid={`integration-failure-${integration.id}`}
          >
            {t(`integrations.failure.${integration.userConnectionFailure}`)}
          </ItemDescription>
        )}
        {integration.description && (
          <ItemDescription>{integration.description}</ItemDescription>
        )}
      </ItemContent>
      <ItemActions>
        <Badge variant={status.badgeVariant}>
          {t(`integrations.status.${status.key}`)}
        </Badge>
        <Button
          variant={status.key === 'actionRequired' ? 'default' : 'outline'}
          size="sm"
          data-testid={`integration-configure-${integration.id}`}
          onClick={() => onAuthorize(integration)}
          disabled={isOAuthPending}
        >
          {actionLabel}
        </Button>
        {canDisconnectOAuth(integration) && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onDisconnect(integration)}
            disabled={isOAuthPending}
          >
            {t('integrations.oauth.disconnect')}
          </Button>
        )}
      </ItemActions>
    </Item>
  );
}

type IntegrationStatusKey = 'actionRequired' | 'connected' | 'optional';

function resolveStatus(integration: McpIntegrationResponseDto): {
  key: IntegrationStatusKey;
  badgeVariant: 'default' | 'destructive' | 'secondary';
} {
  if (integration.userConnectionFailure)
    return { key: 'actionRequired', badgeVariant: 'destructive' };
  if (integration.userAuthorizationRequired !== true) {
    return { key: 'optional', badgeVariant: 'secondary' };
  }
  if (integration.userAuthorized === true) {
    return { key: 'connected', badgeVariant: 'default' };
  }
  return { key: 'actionRequired', badgeVariant: 'destructive' };
}
