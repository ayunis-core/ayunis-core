import { useTranslation } from 'react-i18next';
import type { SkillTemplateResponseDto } from '@ayunis/api-client';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
  ItemActions,
} from '@ayunis/ui/components/item';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import { Switch } from '@ayunis/ui/components/switch';
import { Pencil, Trash2 } from 'lucide-react';

interface SkillTemplateItemProps {
  template: SkillTemplateResponseDto;
  onEdit: () => void;
  onDelete: () => void;
  onToggleEnabled: () => void;
  isDeleting: boolean;
  isToggling: boolean;
}

export function SkillTemplateItem({
  template,
  onEdit,
  onDelete,
  onToggleEnabled,
  isDeleting,
  isToggling,
}: Readonly<SkillTemplateItemProps>) {
  const { t } = useTranslation('super-admin-settings-skills');
  const { t: tCommon } = useTranslation('common');

  return (
    <Item>
      <ItemContent>
        <ItemTitle>{template.name}</ItemTitle>
        <ItemDescription>{template.shortDescription}</ItemDescription>
      </ItemContent>
      <ItemContent>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline">
            {t(`distributionMode.${template.distributionMode}`)}
          </Badge>
        </div>
      </ItemContent>
      <ItemActions>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {template.isActive ? t('status.active') : t('status.inactive')}
          </span>
          <Switch
            checked={template.isActive}
            onCheckedChange={onToggleEnabled}
            disabled={isToggling}
            aria-label={
              template.isActive ? t('status.active') : t('status.inactive')
            }
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onEdit}
          aria-label={tCommon('common.itemActions.edit', {
            name: template.name,
          })}
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          variant="destructive-ghost"
          size="icon"
          onClick={onDelete}
          disabled={isDeleting}
          aria-label={tCommon('common.itemActions.delete', {
            name: template.name,
          })}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </ItemActions>
    </Item>
  );
}
