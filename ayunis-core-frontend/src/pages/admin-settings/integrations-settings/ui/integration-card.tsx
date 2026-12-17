import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import { Switch } from '@ayunis/ui/components/switch';
import { Badge } from '@ayunis/ui/components/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { MoreVertical, Loader2 } from 'lucide-react';
import type { McpIntegration } from '@/pages/admin-settings/integrations-settings/model/types';
import { getIntegrationTypeLabel } from '@/pages/admin-settings/integrations-settings/lib/helpers';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@ayunis/ui/components/item';

interface IntegrationCardProps {
  integration: McpIntegration;
  onEdit: (integration: McpIntegration) => void;
  onDelete: (integration: McpIntegration) => void;
  onToggleEnabled: (integration: McpIntegration, enabled: boolean) => void;
  onValidate: (integration: McpIntegration) => void;
  isTogglingEnabled?: boolean;
  isValidating?: boolean;
}

export function IntegrationCard({
  integration,
  onEdit,
  onDelete,
  onToggleEnabled,
  onValidate,
  isTogglingEnabled = false,
  isValidating = false,
}: Readonly<IntegrationCardProps>) {
  const { t } = useTranslation('admin-settings-integrations');
  const { t: tCommon } = useTranslation('common');
  const isMarketplace = integration.type === 'marketplace';
  // Integrations with required user credentials cannot be validated by the
  // organization-level connection test.
  const requiresUserConfig = integration.userAuthorizationRequired === true;

  return (
    <Item variant="outline" data-testid={`integration-card-${integration.id}`}>
      <ItemContent>
        <ItemTitle>
          {integration.name}
          {isMarketplace && (
            <Badge variant="secondary" className="ml-2">
              {t('integrations.card.marketplace')}
            </Badge>
          )}
          {requiresUserConfig && (
            <Badge variant="outline" className="ml-2">
              {t('integrations.card.userConfigNeeded')}
            </Badge>
          )}
        </ItemTitle>
        <ItemDescription>
          <IntegrationDescription integration={integration} />
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Switch
          id={`integration-${integration.id}`}
          checked={integration.enabled}
          onCheckedChange={(checked) => onToggleEnabled(integration, checked)}
          disabled={isTogglingEnabled}
          aria-label={tCommon('common.activeSwitch', {
            name: integration.name,
          })}
        />
        <TestConnectionButton
          integration={integration}
          onValidate={onValidate}
          isValidating={isValidating}
          requiresUserConfig={requiresUserConfig}
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              data-testid="integration-actions"
            >
              <MoreVertical className="h-4 w-4" />
              <span className="sr-only">{t('integrations.card.openMenu')}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => onEdit(integration)}
              data-testid="integration-edit-action"
            >
              {t('integrations.card.edit')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onDelete(integration)}
              variant="destructive"
            >
              {t('integrations.card.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </ItemActions>
    </Item>
  );
}

function TestConnectionButton({
  integration,
  onValidate,
  isValidating,
  requiresUserConfig,
}: Readonly<{
  integration: McpIntegration;
  onValidate: (integration: McpIntegration) => void;
  isValidating: boolean;
  requiresUserConfig: boolean;
}>) {
  const { t } = useTranslation('admin-settings-integrations');

  const button = (
    <Button
      variant="outline"
      size="sm"
      onClick={() => onValidate(integration)}
      disabled={isValidating || requiresUserConfig}
    >
      {isValidating && <Loader2 className="h-4 w-4 animate-spin" />}
      {isValidating
        ? t('integrations.card.testing')
        : t('integrations.card.testConnection')}
    </Button>
  );

  if (!requiresUserConfig) {
    return button;
  }

  // The disabled button suppresses pointer events, so wrap it in a focusable
  // span that owns the tooltip trigger.
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0}>{button}</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        {t('integrations.card.testConnectionUserConfigTooltip')}
      </TooltipContent>
    </Tooltip>
  );
}

function IntegrationDescription({
  integration,
}: Readonly<{
  integration: McpIntegration;
}>) {
  if (integration.type === 'marketplace') {
    return <>{integration.marketplaceIdentifier ?? ''}</>;
  }

  if (integration.type === 'predefined') {
    return <></>;
  }

  const typeLabel = getIntegrationTypeLabel(integration.type);
  return (
    <>
      {typeLabel} - {integration.serverUrl}
    </>
  );
}
