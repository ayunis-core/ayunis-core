import { useTranslation } from 'react-i18next';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ayunis/ui/components/table';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@ayunis/ui/components/empty';
import { Badge } from '@ayunis/ui/components/badge';
import { Users } from 'lucide-react';
import type { OrgCertificateStatusResponseDto } from '@ayunis/api-client/schemas';
import { formatDate } from '@/shared/lib/format-date';
import { CertificateRowActions } from './CertificateRowActions';
import type { CertificateRowHandlers } from './CertificateRowActions';
import { CertificateStatusBadge } from './CertificateStatusBadge';

interface CertificateOverviewTableProps extends CertificateRowHandlers {
  entries: OrgCertificateStatusResponseDto[];
  /** Only annual orgs have a renewal date, so the column is dropped otherwise. */
  showRenewalColumn: boolean;
  /** The member whose certificate is being rendered right now, if any. */
  downloadingUserId: string | null;
}

export function CertificateOverviewTable({
  entries,
  showRenewalColumn,
  downloadingUserId,
  ...handlers
}: Readonly<CertificateOverviewTableProps>) {
  const { t } = useTranslation('admin-settings-academy');

  // Rendered inside the card, so the filters stay on screen: an empty result
  // here is nearly always "your filter matched nobody", and replacing the card
  // would hide the control needed to undo it.
  if (entries.length === 0) {
    return (
      <Empty>
        <EmptyMedia variant="icon">
          <Users className="text-muted-foreground" />
        </EmptyMedia>
        <EmptyHeader>
          <EmptyTitle>{t('overview.empty')}</EmptyTitle>
          <EmptyDescription>{t('overview.emptyDescription')}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('overview.column.member')}</TableHead>
          <TableHead>{t('overview.column.lastPassed')}</TableHead>
          {showRenewalColumn && (
            <TableHead>{t('overview.column.renewalDue')}</TableHead>
          )}
          <TableHead>{t('overview.column.status')}</TableHead>
          <TableHead>
            <span className="sr-only">{t('overview.column.actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow
            key={entry.userId}
            data-testid={`academy-overview-row-${entry.userId}`}
          >
            <TableCell>
              <div className="font-medium">{entry.name}</div>
              <div className="text-sm text-muted-foreground">{entry.email}</div>
            </TableCell>
            <TableCell>
              <DateOrDash value={entry.completedAt} utc={entry.isExternal} />
            </TableCell>
            {showRenewalColumn && (
              <TableCell>
                <DateOrDash value={entry.expiresAt} utc={entry.isExternal} />
              </TableCell>
            )}
            <TableCell>
              <div className="flex flex-wrap items-center gap-1">
                <CertificateStatusBadge status={entry.status} />
                {entry.isExternal && (
                  <Badge
                    variant="outline"
                    data-testid={`academy-overview-external-${entry.userId}`}
                  >
                    {t('overview.external')}
                  </Badge>
                )}
              </div>
            </TableCell>
            <TableCell className="text-right">
              <CertificateRowActions
                entry={entry}
                downloadingUserId={downloadingUserId}
                {...handlers}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function DateOrDash({
  value,
  utc,
}: Readonly<{ value: string | null; utc: boolean }>) {
  if (value === null) {
    return <span className="text-muted-foreground">—</span>;
  }
  // An external training is midnight UTC of its day; a browser west of UTC
  // would show the day before.
  return <>{formatDate(value, utc ? 'UTC' : undefined)}</>;
}
