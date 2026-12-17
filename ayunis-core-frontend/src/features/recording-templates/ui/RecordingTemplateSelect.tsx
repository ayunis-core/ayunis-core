import { useNavigate } from '@tanstack/react-router';
import { NotepadTextDashed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RecordingTemplateResponseDto } from '@ayunis/api-client/schemas';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@ayunis/ui/components/select';
import { localizedRecordingTemplate } from '@/features/recording-templates/lib/localized-recording-template';
import { isOwnedRecordingTemplate } from '@/features/recording-templates/model/types';
import { OwnerBadge } from '@/features/resource-ownership';

const MANAGE = 'manage-templates';

/**
 * Picks the template a meeting's first minutes come from. It ends with
 * "Vorlagen verwalten", which opens the templates of the Meetings page, or
 * of the meeting's workspace.
 */
export function RecordingTemplateSelect({
  id,
  templates,
  value,
  onValueChange,
  workspaceId,
  disabled = false,
}: Readonly<{
  id?: string;
  templates: readonly RecordingTemplateResponseDto[];
  value: string | undefined;
  onValueChange: (templateId: string) => void;
  workspaceId?: string;
  disabled?: boolean;
}>) {
  const { t } = useTranslation('recording-templates');
  const navigate = useNavigate();

  const select = (next: string) => {
    if (next !== MANAGE) {
      onValueChange(next);
      return;
    }
    void (workspaceId
      ? navigate({
          to: '/workspaces/$workspaceId/recordings/templates',
          params: { workspaceId },
        })
      : navigate({ to: '/recordings/templates' }));
  };

  return (
    <Select value={value ?? ''} onValueChange={select} disabled={disabled}>
      <SelectTrigger
        id={id}
        className="w-full"
        data-testid="recording-template-select"
        data-template-id={value}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {templates.map((template) => (
          <SelectItem
            key={template.id}
            value={template.id}
            data-testid="recording-template-select-option"
            data-template-id={template.id}
          >
            <span className="truncate">
              {localizedRecordingTemplate(template, t).name}
            </span>
            {isOwnedRecordingTemplate(template) ? (
              <OwnerBadge resource={template} showPersonal />
            ) : null}
          </SelectItem>
        ))}
        <SelectSeparator />
        <SelectItem
          value={MANAGE}
          data-testid="recording-template-select-manage"
        >
          <NotepadTextDashed />
          {t('manage')}
        </SelectItem>
      </SelectContent>
    </Select>
  );
}
