import type { TFunction } from 'i18next';
import type { RecordingTemplateResponseDto } from '@ayunis/api-client/schemas';
import type { RecordingTemplateContent } from '@/features/recording-templates/model/types';

/**
 * The name and instructions to show. The backend sends the built-in template
 * in English, the language the minutes are generated with; users read and
 * copy it in their own language.
 */
export function localizedRecordingTemplate(
  template: RecordingTemplateResponseDto,
  t: TFunction<'recording-templates'>,
): RecordingTemplateContent {
  if (template.ownerType !== 'builtIn') {
    return { name: template.name, instructions: template.instructions };
  }
  return { name: t('builtIn.name'), instructions: t('builtIn.instructions') };
}
