import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { CreditRateResponseDto } from '@ayunis/api-client';
import { useUpdateCreditRate } from '@/pages/super-admin-settings/credit-rates/api/useUpdateCreditRate';
import { toUpdateCreditRateDto } from '@/pages/super-admin-settings/credit-rates/lib/to-credit-rate-dto';
import { toCreditRateFormFields } from '@/pages/super-admin-settings/credit-rates/lib/to-credit-rate-form-fields';
import type { CreditRateFormFields } from '@/pages/super-admin-settings/credit-rates/model/types';
import { CreditRateFormDialog } from './CreditRateFormDialog';

interface EditCreditRateDialogProps {
  creditRate: CreditRateResponseDto | null;
  onClose: () => void;
}

export function EditCreditRateDialog({
  creditRate,
  onClose,
}: Readonly<EditCreditRateDialogProps>) {
  const { t } = useTranslation('super-admin-settings-credit-rates');
  const form = useForm<CreditRateFormFields>({
    defaultValues: { name: '', creditsPerEuro: '', isDefault: false },
  });
  const { updateCreditRate, isUpdating } = useUpdateCreditRate(form, onClose);

  useEffect(() => {
    if (creditRate) {
      form.reset(toCreditRateFormFields(creditRate));
    }
  }, [creditRate, form]);

  return (
    <CreditRateFormDialog
      title={t('form.editTitle')}
      open={!!creditRate}
      onOpenChange={(open) => !open && onClose()}
      form={form}
      onSubmit={(fields) =>
        creditRate &&
        updateCreditRate(
          creditRate.id,
          toUpdateCreditRateDto(fields, creditRate),
        )
      }
      isSubmitting={isUpdating}
      submitLabel={t('form.submit')}
      submittingLabel={t('form.submitting')}
    />
  );
}
