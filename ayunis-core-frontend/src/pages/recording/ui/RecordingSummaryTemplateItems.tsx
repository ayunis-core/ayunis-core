import { Link } from '@tanstack/react-router';
import { NotepadTextDashed, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@ayunis/ui/components/dropdown-menu';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import {
  isOwnedRecordingTemplate,
  localizedRecordingTemplate,
  useUsableRecordingTemplates,
} from '@/features/recording-templates';
import { OwnerBadge } from '@/features/resource-ownership';
import { hasMinutesFromTemplate } from '@/pages/recording/lib/recording-summary-templates';

/**
 * The templates minutes can be added from, those the recording has minutes
 * from disabled, then a link to the templates page.
 */
export function RecordingSummaryTemplateItems({
  recording,
  onAdd,
}: Readonly<{
  recording: RecordingResponseDto;
  onAdd: (templateId: string) => void;
}>) {
  const { t } = useTranslation('recording-templates');
  const { templates, isLoading } = useUsableRecordingTemplates(
    recording.workspaceId,
  );

  return (
    <>
      {isLoading ? (
        <DropdownMenuItem disabled>
          <Loader2 className="animate-spin" />
        </DropdownMenuItem>
      ) : null}
      {templates.map((template) => (
        <DropdownMenuItem
          key={template.id}
          disabled={hasMinutesFromTemplate(template, recording.summaries)}
          onSelect={() => onAdd(template.id)}
          data-testid="recording-summary-add-template"
          data-template-id={template.id}
        >
          <span className="truncate">
            {localizedRecordingTemplate(template, t).name}
          </span>
          {isOwnedRecordingTemplate(template) ? (
            <OwnerBadge resource={template} showPersonal className="ml-auto" />
          ) : null}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild data-testid="recording-summary-add-manage">
        {recording.workspaceId ? (
          <Link
            to="/workspaces/$workspaceId/recordings/templates"
            params={{ workspaceId: recording.workspaceId }}
          >
            <NotepadTextDashed />
            {t('manage')}
          </Link>
        ) : (
          <Link to="/recordings/templates">
            <NotepadTextDashed />
            {t('manage')}
          </Link>
        )}
      </DropdownMenuItem>
    </>
  );
}
