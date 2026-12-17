import type { ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { RecordingTemplateResponseDto } from '@ayunis/api-client/schemas';
import { Badge } from '@ayunis/ui/components/badge';
import { localizedRecordingTemplate } from '@/features/recording-templates';
import { SkillListItem } from '@/shared/ui/skill-list-item';

export function RecordingTemplateListItem({
  template,
  workspaceId,
  defaultOf = [],
  actions = null,
}: Readonly<{
  template: RecordingTemplateResponseDto;
  workspaceId?: string;
  /** The owners whose default the template is. */
  defaultOf?: readonly { key: string; label: string }[];
  actions?: ReactNode;
}>) {
  const { t } = useTranslation('recording-templates');
  const navigate = useNavigate();
  const { name, instructions } = localizedRecordingTemplate(template, t);

  const open = () =>
    void (workspaceId
      ? navigate({
          to: '/workspaces/$workspaceId/recordings/templates/$templateId',
          params: { workspaceId, templateId: template.id },
        })
      : navigate({
          to: '/recordings/templates/$templateId',
          params: { templateId: template.id },
        }));

  return (
    <SkillListItem
      testId={`recording-template-${template.id}`}
      title={
        <>
          {name}
          {defaultOf.map((owner) => (
            <Badge
              key={owner.key}
              variant="secondary"
              data-testid={`recording-template-default-badge-${owner.key.replace(':', '-')}`}
            >
              {t('defaults.badge', { owner: owner.label })}
            </Badge>
          ))}
        </>
      }
      description={instructions}
      onClick={open}
      actions={actions}
    />
  );
}
