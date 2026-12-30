import { useForm, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { EnvironmentResponseDto } from '@ayunis/api-client';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import { Textarea } from '@ayunis/ui/components/textarea';
import { useUpdateEnvironment } from '@/pages/admin-settings/environment-detail/api/useUpdateEnvironment';
import { toEnvironmentGeneralFormFields } from '@/pages/admin-settings/environment-detail/lib/environment-form';
import type { EnvironmentGeneralFormFields } from '@/pages/admin-settings/environment-detail/model/types';

interface FieldProps {
  form: UseFormReturn<EnvironmentGeneralFormFields>;
}

interface DescriptionFieldProps extends FieldProps {
  /** Used while the description is empty. */
  descriptionFromInstructions: string | null;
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

function DescriptionField({
  form,
  descriptionFromInstructions,
}: Readonly<DescriptionFieldProps>) {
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
              placeholder={
                descriptionFromInstructions ??
                t('detail.descriptionPlaceholder')
              }
              data-testid="environment-description"
            />
          </FormControl>
          {descriptionFromInstructions && (
            <FormDescription data-testid="environment-description-fallback">
              {t('detail.descriptionFromInstructions')}
            </FormDescription>
          )}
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

/** Saved with its own button, apart from the switches that save at once. */
export function EnvironmentGeneralFields({
  environment,
}: Readonly<{ environment: EnvironmentResponseDto }>) {
  const { t } = useTranslation('admin-settings-environments');
  const form = useForm<EnvironmentGeneralFormFields>({
    defaultValues: toEnvironmentGeneralFormFields(environment),
  });
  const { updateEnvironment, isUpdating } = useUpdateEnvironment(
    environment.id,
    form,
  );

  return (
    <Form {...form}>
      <form onSubmit={(e) => void form.handleSubmit(updateEnvironment)(e)}>
        <Card>
          <CardHeader>
            <CardTitle>{t('detail.general')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <NameField form={form} />
            <DescriptionField
              form={form}
              descriptionFromInstructions={
                environment.descriptionFromInstructions
              }
            />
            <InstructionsField form={form} />
          </CardContent>
          <CardFooter className="justify-end">
            <Button
              type="submit"
              disabled={isUpdating || !form.formState.isDirty}
              data-testid="environment-save"
            >
              {isUpdating ? t('detail.saving') : t('detail.save')}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </Form>
  );
}
