import type { SuperAdminCatalogModelsControllerGetAllCatalogModels200Item } from '@ayunis/api-client';
import { isLanguageModel, isEmbeddingModel } from '@/features/models';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
  ItemActions,
} from '@ayunis/ui/components/item';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import { Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ProviderFlag, ModelTierStars } from '@ayunis/chat/model-presentation';

interface ModelItemProps {
  model: SuperAdminCatalogModelsControllerGetAllCatalogModels200Item;
  onEdit: () => void;
  onDelete: () => void;
  isDeleting: boolean;
}

export function ModelItem({
  model,
  onEdit,
  onDelete,
  isDeleting,
}: Readonly<ModelItemProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const { t: tCommon } = useTranslation('common');
  const isLanguage = isLanguageModel(model);
  const isEmbedding = isEmbeddingModel(model);

  return (
    <Item>
      <ItemContent>
        <ItemTitle>
          <ProviderFlag provider={model.provider} className="mr-1" />
          {model.displayName}
          {isLanguage && model.tier && <ModelTierStars tier={model.tier} />}
          {isLanguage && model.hasProviderFault && (
            <Badge
              variant="secondary"
              className="ml-2"
              data-testid="model-catalog-provider-fault-badge"
            >
              {t('models.catalog.providerFaultBadge')}
            </Badge>
          )}
          {model.isArchived && (
            <Badge variant="secondary" className="ml-2">
              {t('models.catalog.archivedBadge')}
            </Badge>
          )}
        </ItemTitle>
        <ItemDescription>
          <span className="font-medium">{model.name}</span> · {model.provider}
        </ItemDescription>
      </ItemContent>
      <ItemContent className="items-end">
        <div className="flex flex-wrap justify-end gap-1.5">
          {isLanguage && (
            <>
              {model.canStream && (
                <Badge variant="outline">
                  {t('models.catalog.streamingBadge')}
                </Badge>
              )}
              {model.canUseTools && (
                <Badge variant="outline">
                  {t('models.catalog.toolsBadge')}
                </Badge>
              )}
              {model.canVision && (
                <Badge variant="outline">
                  {t('models.catalog.visionBadge')}
                </Badge>
              )}
              {model.isReasoning && (
                <Badge variant="outline">
                  {t('models.catalog.reasoningBadge')}
                </Badge>
              )}
            </>
          )}
          {isEmbedding && <Badge variant="outline">{model.dimensions}d</Badge>}
        </div>
      </ItemContent>
      <ItemActions>
        <Button
          variant="ghost"
          size="icon"
          onClick={onEdit}
          aria-label={tCommon('common.itemActions.edit', {
            name: model.displayName,
          })}
          data-testid={`model-catalog-edit-${model.id}`}
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          variant="destructive-ghost"
          size="icon"
          onClick={onDelete}
          disabled={isDeleting}
          aria-label={tCommon('common.itemActions.delete', {
            name: model.displayName,
          })}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </ItemActions>
    </Item>
  );
}
