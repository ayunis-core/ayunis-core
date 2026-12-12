import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  CreditRateOverviewResponseDto,
  CreditRateResponseDto,
} from '@ayunis/api-client';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { ItemGroup, ItemSeparator } from '@ayunis/ui/components/item';
import { useDeleteCreditRate } from '@/pages/super-admin-settings/credit-rates/api/useDeleteCreditRate';
import SuperAdminSettingsLayout from '@/pages/super-admin-settings/super-admin-settings-layout';
import { useConfirmation } from '@/widgets/confirmation-modal';
import { CreateCreditRateDialog } from './CreateCreditRateDialog';
import { CreditRateItem } from './CreditRateItem';
import { EditCreditRateDialog } from './EditCreditRateDialog';

interface CreditRatesPageProps {
  creditRates: CreditRateOverviewResponseDto[];
}

export default function CreditRatesPage({
  creditRates,
}: Readonly<CreditRatesPageProps>) {
  const { t } = useTranslation('super-admin-settings-credit-rates');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editCreditRate, setEditCreditRate] =
    useState<CreditRateResponseDto | null>(null);
  const { deleteCreditRate, isDeleting } = useDeleteCreditRate();
  const { confirm } = useConfirmation();

  function handleDelete(creditRate: CreditRateResponseDto) {
    confirm({
      title: t('delete.title'),
      description: t('delete.description', { name: creditRate.name }),
      confirmText: t('delete.confirm'),
      cancelText: t('delete.cancel'),
      variant: 'destructive',
      onConfirm: () => deleteCreditRate(creditRate.id),
    });
  }

  return (
    <SuperAdminSettingsLayout
      pageTitle={t('page.title')}
      action={
        <Button
          size="sm"
          onClick={() => setCreateDialogOpen(true)}
          data-testid="credit-rates-create"
        >
          {t('page.createButton')}
        </Button>
      }
    >
      <Card>
        <CardHeader>
          <CardTitle>{t('page.title')}</CardTitle>
          <CardDescription>{t('page.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {creditRates.length === 0 ? (
            <div className="flex flex-col items-center justify-center space-y-2 py-10 text-center">
              <h3 className="text-lg font-semibold">{t('page.empty')}</h3>
              <p className="text-sm text-muted-foreground max-w-sm">
                {t('page.emptyDescription')}
              </p>
            </div>
          ) : (
            <ItemGroup>
              {creditRates.map((creditRate, index) => (
                <Fragment key={creditRate.id}>
                  <CreditRateItem
                    creditRate={creditRate}
                    onEdit={() => setEditCreditRate(creditRate)}
                    onDelete={() => handleDelete(creditRate)}
                    isDeleting={isDeleting}
                  />
                  {index < creditRates.length - 1 && <ItemSeparator />}
                </Fragment>
              ))}
            </ItemGroup>
          )}
        </CardContent>
      </Card>

      <CreateCreditRateDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
      <EditCreditRateDialog
        creditRate={editCreditRate}
        onClose={() => setEditCreditRate(null)}
      />
    </SuperAdminSettingsLayout>
  );
}
