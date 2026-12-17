import { useTranslation } from 'react-i18next';
import type { RecordingTemplateDefaultResponseDto } from '@ayunis/api-client/schemas';
import {
  appliedRecordingTemplateDefault,
  localizedRecordingTemplate,
} from '@/features/recording-templates';
import {
  ownerKey,
  type CreationOwnerSelection,
} from '@/features/resource-ownership';

/**
 * The template an owner's meetings start with, marked as inherited when it
 * is the organisation's default.
 */
export function RecordingTemplateDefaultMarker({
  owner,
  defaults,
}: Readonly<{
  owner: CreationOwnerSelection;
  defaults: readonly RecordingTemplateDefaultResponseDto[];
}>) {
  const { t } = useTranslation('recording-templates');
  const { template, source } = appliedRecordingTemplateDefault(owner, defaults);
  const { name } = localizedRecordingTemplate(template, t);

  return (
    <p
      className="text-sm text-muted-foreground"
      data-testid={`recording-template-default-${ownerKey(owner).replace(':', '-')}`}
      data-template-id={template.id}
      data-source={source}
    >
      {source === 'org'
        ? t('defaults.markerInherited', { name })
        : t('defaults.marker', { name })}
    </p>
  );
}
