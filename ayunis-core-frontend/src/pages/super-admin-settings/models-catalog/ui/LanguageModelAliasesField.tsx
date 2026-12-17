import { useFieldArray, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Button } from '@ayunis/ui/components/button';
import { Input } from '@ayunis/ui/components/input';
import type { LanguageModelFormData } from '@/pages/super-admin-settings/models-catalog/model/types';

interface LanguageModelAliasesFieldProps {
  form: UseFormReturn<LanguageModelFormData>;
  disabled: boolean;
}

interface AliasRowProps extends LanguageModelAliasesFieldProps {
  index: number;
  canRemove: boolean;
  onEdit: () => void;
  onRemove: () => void;
}

function AliasRow({
  form,
  index,
  disabled,
  canRemove,
  onEdit,
  onRemove,
}: Readonly<AliasRowProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  return (
    <div className="flex items-start gap-2">
      <FormField
        control={form.control}
        name={`aliases.${index}.value`}
        rules={{
          validate: (value) =>
            value.trim() !== '' ||
            t('models.catalog.validation.aliases.isNotEmpty'),
        }}
        render={({ field }) => (
          <FormItem className="flex-1">
            <FormControl>
              <Input
                {...field}
                onChange={(event) => {
                  onEdit();
                  field.onChange(event);
                }}
                placeholder={t('models.catalog.dialog.aliasPlaceholder')}
                aria-label={t('models.catalog.dialog.aliasLabel', {
                  number: index + 1,
                })}
                disabled={disabled}
                data-testid={`model-catalog-alias-${index}`}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onRemove}
        disabled={disabled || !canRemove}
        aria-label={t('models.catalog.dialog.removeAlias')}
        data-testid={`model-catalog-remove-alias-${index}`}
      >
        <Trash2Icon />
      </Button>
    </div>
  );
}

export function LanguageModelAliasesField({
  form,
  disabled,
}: Readonly<LanguageModelAliasesFieldProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'aliases',
  });
  const listError = form.formState.errors.aliases?.message;
  // A list-level error from the backend is not cleared by field validation,
  // so it would block every later submit.
  const clearListError = () => form.clearErrors('aliases');

  return (
    <div className="space-y-2">
      <FormLabel>{t('models.catalog.dialog.aliases')}</FormLabel>
      {fields.map((item, index) => (
        <AliasRow
          key={item.id}
          form={form}
          index={index}
          disabled={disabled}
          canRemove={fields.length > 1}
          onEdit={clearListError}
          onRemove={() => {
            clearListError();
            remove(index);
          }}
        />
      ))}
      {listError && (
        <p role="alert" className="text-destructive text-sm font-medium">
          {listError}
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-testid="model-catalog-add-alias"
        disabled={disabled}
        onClick={() => {
          clearListError();
          append({ value: '' });
        }}
      >
        <PlusIcon />
        {t('models.catalog.dialog.addAlias')}
      </Button>
    </div>
  );
}
