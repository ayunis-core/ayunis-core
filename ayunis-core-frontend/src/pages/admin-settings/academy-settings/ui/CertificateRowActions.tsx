import { useTranslation } from 'react-i18next';
import { Loader2, MoreHorizontal } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import type { OrgCertificateStatusResponseDto } from '@ayunis/api-client/schemas';
import {
  hasExternalTraining,
  hasParticipationConfirmation,
} from '@/pages/admin-settings/academy-settings/model/external-training';

export interface OverviewMember {
  userId: string;
  name: string;
}

export interface CertificateRowHandlers {
  onDownloadCertificate: (userId: string) => void;
  onAddExternalTraining: (member: OverviewMember) => void;
  onRemoveExternalTraining: (member: OverviewMember) => void;
}

interface CertificateRowActionsProps extends CertificateRowHandlers {
  entry: OrgCertificateStatusResponseDto;
  /** The member whose certificate is being rendered right now, if any. */
  downloadingUserId: string | null;
}

export function CertificateRowActions({
  entry,
  downloadingUserId,
  onDownloadCertificate,
  onAddExternalTraining,
  onRemoveExternalTraining,
}: Readonly<CertificateRowActionsProps>) {
  const { t } = useTranslation('admin-settings-academy');
  const { userId, name } = entry;
  const member = { userId, name };
  const isDownloading = downloadingUserId === userId;
  const hasTraining = hasExternalTraining(entry);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('overview.actions.menu', { name })}
          aria-busy={isDownloading}
          data-testid={`academy-row-actions-${userId}`}
        >
          {isDownloading ? (
            <Loader2 className="animate-spin" />
          ) : (
            <MoreHorizontal />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {hasParticipationConfirmation(entry) && (
          <DropdownMenuItem
            onClick={() => onDownloadCertificate(userId)}
            disabled={downloadingUserId !== null}
            data-testid={`academy-row-download-${userId}`}
          >
            {t('overview.actions.download')}
          </DropdownMenuItem>
        )}
        {hasParticipationConfirmation(entry) && <DropdownMenuSeparator />}
        <DropdownMenuItem
          onClick={() => onAddExternalTraining(member)}
          data-testid={`academy-row-${hasTraining ? 'edit' : 'add'}-${userId}`}
        >
          {t(hasTraining ? 'overview.actions.edit' : 'overview.actions.add')}
        </DropdownMenuItem>
        {hasTraining && (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => onRemoveExternalTraining(member)}
            data-testid={`academy-row-remove-${userId}`}
          >
            {t('overview.actions.remove')}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
