import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { RecordingTemplateResponseDto } from '@ayunis/api-client/schemas';
import { localizedRecordingTemplate } from '@/features/recording-templates';
import { SkillListItem } from '@/shared/ui/skill-list-item';

export function RecordingTemplateListItem({
  template,
  workspaceId,
}: Readonly<{
  template: RecordingTemplateResponseDto;
  workspaceId?: string;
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
      title={name}
      description={instructions}
      onClick={open}
      actions={null}
    />
  );
}
