import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useCreateCreditRate } from '@/pages/super-admin-settings/credit-rates/api/useCreateCreditRate';
import { toCreditRateDto } from '@/pages/super-admin-settings/credit-rates/lib/to-credit-rate-dto';
import type { CreditRateFormFields } from '@/pages/super-admin-settings/credit-rates/model/types';
import { CreditRateFormDialog } from './CreditRateFormDialog';

interface CreateCreditRateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateCreditRateDialog({
  open,
  onOpenChange,
}: Readonly<CreateCreditRateDialogProps>) {
  const { t } = useTranslation('super-admin-settings-credit-rates');
  const form = useForm<CreditRateFormFields>({
    defaultValues: { name: '', creditsPerEuro: '', isDefault: false },
  });
  const { createCreditRate, isCreating } = useCreateCreditRate(form, () => {
    onOpenChange(false);
    form.reset();
  });

  return (
    <CreditRateFormDialog
      title={t('form.createTitle')}
      open={open}
      onOpenChange={onOpenChange}
      form={form}
      onSubmit={(fields) => createCreditRate(toCreditRateDto(fields))}
      isSubmitting={isCreating}
      submitLabel={t('form.create')}
      submittingLabel={t('form.creating')}
    />
  );
}
