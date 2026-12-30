import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import { Textarea } from '@ayunis/ui/components/textarea';
import type { EnvironmentFormFields } from '@/pages/admin-settings/environment-detail/model/types';

interface FieldProps {
  form: UseFormReturn<EnvironmentFormFields>;
}

function NameField({ form }: Readonly<FieldProps>) {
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
          <FormLabel>{t('detail.nameLabel')}</FormLabel>
          <FormControl>
            <Input {...field} data-testid="environment-name" />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function DescriptionField({ form }: Readonly<FieldProps>) {
  const { t } = useTranslation('admin-settings-environments');
  return (
    <FormField
      control={form.control}
      name="description"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('detail.descriptionLabel')}</FormLabel>
          <FormControl>
            <Textarea
              {...field}
              rows={3}
              placeholder={t('detail.descriptionPlaceholder')}
              data-testid="environment-description"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function InstructionsField({ form }: Readonly<FieldProps>) {
  const { t } = useTranslation('admin-settings-environments');
  return (
    <FormField
      control={form.control}
      name="instructions"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('detail.instructionsLabel')}</FormLabel>
          <FormControl>
            <Textarea
              {...field}
              rows={6}
              data-testid="environment-instructions"
            />
          </FormControl>
          <FormDescription>
            {t('detail.instructionsDescription')}
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function EnvironmentGeneralFields({ form }: Readonly<FieldProps>) {
  const { t } = useTranslation('admin-settings-environments');

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('detail.general')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <NameField form={form} />
        <DescriptionField form={form} />
        <InstructionsField form={form} />
      </CardContent>
    </Card>
  );
}
