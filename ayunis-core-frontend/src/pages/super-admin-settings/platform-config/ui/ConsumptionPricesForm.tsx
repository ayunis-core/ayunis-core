import { useTranslation } from 'react-i18next';
import type { ConsumptionPricesDto } from '@ayunis/api-client/schemas';
import { Button } from '@ayunis/ui/components/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import { Loader2 } from 'lucide-react';
import useSetConsumptionPrices from '@/pages/super-admin-settings/platform-config/api/useSetConsumptionPrices';
import type { ConsumptionPricesFormValues } from '@/pages/super-admin-settings/platform-config/model/types';

const PRICE_FIELDS: (keyof ConsumptionPricesFormValues)[] = [
  'transcriptionEurPerMinute',
  'ocrEurPerPage',
];

export default function ConsumptionPricesForm({
  prices,
}: Readonly<{ prices: ConsumptionPricesDto }>) {
  const { t } = useTranslation('super-admin-settings-platform-config');
  const { form, onSubmit, resetForm, isLoading } =
    useSetConsumptionPrices(prices);

  return (
    <Form {...form}>
      <form
        onSubmit={(e) => {
          void form.handleSubmit(onSubmit)(e);
        }}
        className="space-y-4"
      >
        {PRICE_FIELDS.map((name) => (
          <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t(`consumptionPrices.fields.${name}`)}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    inputMode="decimal"
                    placeholder={t('consumptionPrices.noPrice')}
                    className="max-w-xs"
                    disabled={isLoading}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
        <p className="text-sm text-muted-foreground">
          {t('consumptionPrices.hint')}
        </p>
        {form.formState.isDirty && (
          <div className="flex gap-2">
            <Button size="sm" type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('consumptionPrices.save')}
            </Button>
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={resetForm}
              disabled={isLoading}
            >
              {t('consumptionPrices.cancel')}
            </Button>
          </div>
        )}
      </form>
    </Form>
  );
}
