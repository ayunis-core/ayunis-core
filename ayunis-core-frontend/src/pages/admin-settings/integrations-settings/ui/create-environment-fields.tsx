import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import { Textarea } from '@ayunis/ui/components/textarea';
import type { CreateEnvironmentFormData } from '@/pages/admin-settings/integrations-settings/model/environments';

interface CreateEnvironmentFieldsProps {
  form: UseFormReturn<CreateEnvironmentFormData>;
  disabled: boolean;
}

function NameField({ form, disabled }: Readonly<CreateEnvironmentFieldsProps>) {
  const { t } = useTranslation('admin-settings-environments');
  return (
    <FormField
      control={form.control}
      name="name"
      rules={{
        validate: (value) =>
          value.trim().length > 0 || t('validation.name.isNotEmpty'),
        maxLength: { value: 100, message: t('validation.name.maxLength') },
      }}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('createDialog.nameLabel')}</FormLabel>
          <FormControl>
            <Input
              {...field}
              placeholder={t('createDialog.namePlaceholder')}
              disabled={disabled}
              data-testid="environment-create-name"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function DescriptionField({
  form,
  disabled,
}: Readonly<CreateEnvironmentFieldsProps>) {
  const { t } = useTranslation('admin-settings-environments');
  return (
    <FormField
      control={form.control}
      name="description"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('createDialog.descriptionLabel')}</FormLabel>
          <FormControl>
            <Textarea
              {...field}
              rows={3}
              placeholder={t('createDialog.descriptionPlaceholder')}
              disabled={disabled}
              data-testid="environment-create-description"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function CreateEnvironmentFields(
  props: Readonly<CreateEnvironmentFieldsProps>,
) {
  return (
    <>
      <NameField {...props} />
      <DescriptionField {...props} />
    </>
  );
}
