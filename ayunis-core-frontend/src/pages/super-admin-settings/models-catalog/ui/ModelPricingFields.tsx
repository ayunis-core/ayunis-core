import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import type { ModelPricingFormData } from '@/pages/super-admin-settings/models-catalog/model/types';

interface ModelPricingFieldsProps<
  T extends FieldValues & ModelPricingFormData,
> {
  form: UseFormReturn<T>;
  disabled: boolean;
}

export function ModelPricingFields<
  T extends FieldValues & ModelPricingFormData,
>({ form, disabled }: Readonly<ModelPricingFieldsProps<T>>) {
  const { t } = useTranslation('super-admin-settings-org');
  return (
    <div className="space-y-4 rounded-md border p-4">
      <h4 className="text-sm font-medium">
        {t('models.catalog.dialog.pricingTitle')}
      </h4>

      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name={'inputTokenCost' as Path<T>}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('models.catalog.dialog.inputCost')}</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  placeholder={t('models.catalog.dialog.inputCostPlaceholder')}
                  data-testid="model-catalog-input-token-cost"
                  disabled={disabled}
                  value={field.value ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    field.onChange(val === '' ? undefined : Number(val));
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name={'outputTokenCost' as Path<T>}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('models.catalog.dialog.outputCost')}</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  placeholder={t('models.catalog.dialog.outputCostPlaceholder')}
                  data-testid="model-catalog-output-token-cost"
                  disabled={disabled}
                  value={field.value ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    field.onChange(val === '' ? undefined : Number(val));
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  );
}
