import type { UseFormReturn } from 'react-hook-form';
import type { LanguageModelFormData } from '@/pages/super-admin-settings/models-catalog/model/types';

export function setTakenAliasErrors(
  form: UseFormReturn<LanguageModelFormData>,
  takenAliases: unknown,
  message: string,
): void {
  const taken = new Set(Array.isArray(takenAliases) ? takenAliases : []);
  const indices = form
    .getValues('aliases')
    .flatMap(({ value }, index) => (taken.has(value.trim()) ? [index] : []));
  if (indices.length === 0) {
    form.setError('aliases', { message });
    return;
  }
  for (const index of indices) {
    form.setError(`aliases.${index}.value`, { message });
  }
}
