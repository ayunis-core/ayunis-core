import type { TFunction } from 'i18next';
import type {
  RecordingSummaryStateDto,
  RecordingTemplateResponseDto,
} from '@ayunis/api-client/schemas';

/**
 * Whether the recording has minutes from the template, which then cannot be
 * added again until they are deleted. Minutes whose template was deleted
 * block no template.
 */
export function hasMinutesFromTemplate(
  template: RecordingTemplateResponseDto,
  summaries: readonly RecordingSummaryStateDto[],
): boolean {
  return summaries.some((summary) =>
    template.ownerType === 'builtIn'
      ? summary.builtInTemplate
      : summary.templateId === template.id,
  );
}

/**
 * The name of the template minutes were generated from, as it was then; the
 * built-in template's in the user's language.
 */
export function recordingSummaryName(
  summary: RecordingSummaryStateDto,
  t: TFunction<'recordings'>,
): string {
  return summary.builtInTemplate
    ? t('detail.summary.builtInTemplate')
    : (summary.templateName ?? '');
}
