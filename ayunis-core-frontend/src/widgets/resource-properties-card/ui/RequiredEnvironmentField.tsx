import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  FormControl,
  FormDescription,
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
import { useAccessibleEnvironments } from '@/widgets/resource-properties-card/api/useAccessibleEnvironments';

const NONE = 'none';

/**
 * The remote environment a skill works with, chosen from those the user may
 * use. One chosen by someone else that the user may not use stays selected,
 * shown without its name.
 */
export function RequiredEnvironmentField<T extends FieldValues>({
  control,
  name,
  disabled,
}: Readonly<{
  control: Control<T>;
  name: FieldPath<T>;
  disabled: boolean;
}>) {
  const { t } = useTranslation('skill');
  const { environments, isLoaded, error } = useAccessibleEnvironments();
  // Without the list, a stored environment can't be judged or changed.
  const isUnknown = !isLoaded || !!error;
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const value = (field.value as string | null | undefined) ?? NONE;
        const unavailable =
          value !== NONE &&
          !isUnknown &&
          !environments.some(({ id }) => id === value);
        return (
          <FormItem>
            <FormLabel>{t('properties.form.environmentLabel')}</FormLabel>
            <Select
              value={value}
              onValueChange={(selected) =>
                field.onChange(selected === NONE ? null : selected)
              }
              disabled={disabled || isUnknown}
            >
              <FormControl>
                <SelectTrigger data-testid="skill-required-environment">
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem
                  value={NONE}
                  data-testid="skill-required-environment-none"
                >
                  {t('properties.form.environmentNone')}
                </SelectItem>
                {environments.map((environment) => (
                  <SelectItem
                    key={environment.id}
                    value={environment.id}
                    data-testid={`skill-required-environment-${environment.id}`}
                  >
                    {environment.name}
                  </SelectItem>
                ))}
                {unavailable && (
                  <SelectItem value={value} disabled>
                    {t('properties.form.environmentUnavailable')}
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            <FormDescription>
              {t('properties.form.environmentHint')}
            </FormDescription>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
