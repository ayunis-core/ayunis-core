import { useTranslation } from 'react-i18next';
import type { UseFormReturn } from 'react-hook-form';
import type { FairUseWindowsDto } from '@ayunis/api-client/schemas';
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
import useSetFairUseWindows from '@/pages/super-admin-settings/platform-config/api/useSetFairUseWindows';
import type {
  FairUseWindowName,
  FairUseWindowsFormValues,
} from '@/pages/super-admin-settings/platform-config/model/types';

const WINDOWS: FairUseWindowName[] = ['short', 'long'];
const FIELDS = ['length', 'amountEur'] as const;

function WindowFields({
  name,
  form,
  disabled,
}: Readonly<{
  name: FairUseWindowName;
  form: UseFormReturn<FairUseWindowsFormValues>;
  disabled: boolean;
}>) {
  const { t } = useTranslation('super-admin-settings-platform-config');

  return (
    <fieldset className="space-y-2 rounded-md border p-4">
      <legend className="px-1 text-sm font-medium">
        {t(`fairUseWindows.${name}.title`)}
      </legend>
      <div className="flex flex-wrap items-start gap-3">
        {FIELDS.map((field) => (
          <FormField
            key={field}
            control={form.control}
            name={`${name}.${field}`}
            render={({ field: input }) => (
              <FormItem className="w-48">
                <FormLabel>{t(`fairUseWindows.${name}.${field}`)}</FormLabel>
                <FormControl>
                  <Input
                    {...input}
                    data-testid={`fair-use-window-${name}-${field}`}
                    inputMode="decimal"
                    disabled={disabled}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
      </div>
    </fieldset>
  );
}

export default function FairUseWindowsForm({
  windows,
}: Readonly<{ windows: FairUseWindowsDto }>) {
  const { t } = useTranslation('super-admin-settings-platform-config');
  const { form, onSubmit, resetForm, isLoading } =
    useSetFairUseWindows(windows);

  return (
    <Form {...form}>
      <form
        onSubmit={(e) => {
          void form.handleSubmit(onSubmit)(e);
        }}
        className="space-y-4"
      >
        {WINDOWS.map((name) => (
          <WindowFields
            key={name}
            name={name}
            form={form}
            disabled={isLoading}
          />
        ))}
        {form.formState.isDirty && (
          <div className="flex gap-2">
            <Button size="sm" type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('fairUseWindows.save')}
            </Button>
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={resetForm}
              disabled={isLoading}
            >
              {t('fairUseWindows.cancel')}
            </Button>
          </div>
        )}
      </form>
    </Form>
  );
}
