import type { TFunction } from 'i18next';
import * as z from 'zod';

/** The limits the backend applies to names and instructions, as for skills. */
export function recordingTemplateContentSchema(
  t: TFunction<'recording-templates'>,
) {
  return z.object({
    name: z
      .string()
      .min(1, t('validation.nameRequired'))
      .max(100, t('validation.nameTooLong'))
      .regex(/^\S(.*\S)?$/, t('validation.nameSpaces'))
      .refine((name) => !name.includes('  '), t('validation.nameSpaces')),
    instructions: z.string().min(1, t('validation.instructionsRequired')),
  });
}
