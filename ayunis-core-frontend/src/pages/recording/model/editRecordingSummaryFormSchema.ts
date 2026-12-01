import * as z from 'zod';

/** As `EditRecordingSummaryDto` allows. */
export const RECORDING_SUMMARY_MAX_LENGTH = 100_000;

export function editRecordingSummaryFormSchema(t: (key: string) => string) {
  return z.object({
    content: z
      .string()
      .trim()
      .min(1, t('detail.summary.edit.contentRequired'))
      .max(
        RECORDING_SUMMARY_MAX_LENGTH,
        t('detail.summary.edit.contentTooLong'),
      ),
  });
}

export type EditRecordingSummaryFormValues = z.infer<
  ReturnType<typeof editRecordingSummaryFormSchema>
>;
