import { Link } from '@tanstack/react-router';
import { NotepadTextDashed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';

/** Opens the templates of the Meetings page, or of a workspace. */
export function ManageRecordingTemplatesButton({
  workspaceId,
}: Readonly<{ workspaceId?: string }>) {
  const { t } = useTranslation('recording-templates');
  return (
    <Button
      variant="outline"
      size="sm"
      asChild
      data-testid="recording-templates-manage"
    >
      {workspaceId ? (
        <Link
          to="/workspaces/$workspaceId/recordings/templates"
          params={{ workspaceId }}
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
    </Button>
  );
}
