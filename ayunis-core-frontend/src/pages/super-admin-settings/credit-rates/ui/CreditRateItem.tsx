import { Link } from '@tanstack/react-router';
import { Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { CreditRateOverviewResponseDto } from '@ayunis/api-client';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@ayunis/ui/components/item';

interface CreditRateItemProps {
  creditRate: CreditRateOverviewResponseDto;
  onEdit: () => void;
  onDelete: () => void;
  isDeleting: boolean;
}

export function CreditRateItem({
  creditRate,
  onEdit,
  onDelete,
  isDeleting,
}: Readonly<CreditRateItemProps>) {
  const { t, i18n } = useTranslation('super-admin-settings-credit-rates');

  return (
    <Item data-testid="credit-rate-item">
      <ItemContent>
        <ItemTitle>
          <Link
            to="/super-admin-settings/credit-rates/$id"
            params={{ id: creditRate.id }}
            className="hover:underline"
            data-testid="credit-rate-link"
          >
            {creditRate.name}
          </Link>
          {creditRate.isDefault && (
            <Badge
              variant="secondary"
              className="ml-2"
              data-testid="credit-rate-default-badge"
            >
              {t('item.default')}
            </Badge>
          )}
        </ItemTitle>
        <ItemDescription>
          {t('item.creditsPerEuro', {
            value: new Intl.NumberFormat(i18n.language).format(
              creditRate.creditsPerEuro,
            ),
          })}
          {' · '}
          <span data-testid="credit-rate-org-count">
            {t('item.orgCount', { count: creditRate.orgCount })}
          </span>
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          variant="ghost"
          size="icon"
          onClick={onEdit}
          aria-label={t('item.edit')}
          data-testid="credit-rate-edit"
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          variant="destructive-ghost"
          size="icon"
          onClick={onDelete}
          disabled={isDeleting}
          aria-label={t('item.delete')}
          data-testid="credit-rate-delete"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </ItemActions>
    </Item>
  );
}
