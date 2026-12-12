import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ayunis/ui/components/select';
import type { EmbeddingModelFormData } from '@/pages/super-admin-settings/models-catalog/model/types';

const DIMENSIONS = [
  { value: 1024, label: '1024' },
  { value: 1536, label: '1536' },
  { value: 2048, label: '2048' },
  { value: 2560, label: '2560' },
] as const;

interface EmbeddingDimensionsFieldProps {
  form: UseFormReturn<EmbeddingModelFormData>;
  disabled: boolean;
  /** Use "value" for controlled (edit) mode, "defaultValue" for uncontrolled (create) mode */
  mode: 'create' | 'edit';
}

export function EmbeddingDimensionsField({
  form,
  disabled,
  mode,
}: Readonly<EmbeddingDimensionsFieldProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  return (
    <FormField
      control={form.control}
      name="dimensions"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('models.catalog.dialog.dimensions')}</FormLabel>
          <Select
            onValueChange={(value) => field.onChange(Number(value))}
            {...(mode === 'edit'
              ? { value: String(field.value) }
              : { defaultValue: String(field.value) })}
            disabled={disabled}
          >
            <FormControl>
              <SelectTrigger>
                <SelectValue
                  placeholder={t('models.catalog.dialog.dimensionsPlaceholder')}
                />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {DIMENSIONS.map((dim) => (
                <SelectItem key={dim.value} value={String(dim.value)}>
                  {dim.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
