import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import type {
  CertificateValidityStatus,
  OrgCertificateStatusResponseDto,
  PaginationDto,
} from '@ayunis/api-client/schemas';
import { AcademyAccessMode } from '@ayunis/api-client/schemas';
import { usePaginationLabels } from '@/shared/hooks/usePaginationLabels';
import { useDownloadMemberCertificate } from '@/pages/admin-settings/academy-settings/api/useDownloadMemberCertificate';
import { useRemoveMemberExternalTraining } from '@/pages/admin-settings/academy-settings/api/useRemoveMemberExternalTraining';
import { CertificateOverviewFilters } from './CertificateOverviewFilters';
import { CertificateOverviewTable } from './CertificateOverviewTable';
import { ExternalTrainingDialog } from './ExternalTrainingDialog';
import type { ExternalTrainingMember } from './ExternalTrainingDialog';

interface CertificateOverviewCardProps {
  entries: OrgCertificateStatusResponseDto[];
  pagination: PaginationDto;
  mode: AcademyAccessMode;
  currentPage: number;
  search?: string;
  status?: CertificateValidityStatus;
}

export function CertificateOverviewCard({
  entries,
  pagination,
  mode,
  currentPage,
  search,
  status,
}: Readonly<CertificateOverviewCardProps>) {
  const paginationLabels = usePaginationLabels();
  const { t } = useTranslation('admin-settings-academy');
  const totalPages = Math.ceil((pagination.total ?? 0) / pagination.limit);
  const { downloadCertificate, downloadingUserId } =
    useDownloadMemberCertificate();
  const { removeTraining } = useRemoveMemberExternalTraining();
  const [trainingMember, setTrainingMember] =
    useState<ExternalTrainingMember | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('overview.title')}</CardTitle>
        <CardDescription>{t('overview.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <CertificateOverviewFilters
          search={search}
          status={status}
          mode={mode}
        />
        <CertificateOverviewTable
          entries={entries}
          showRenewalColumn={mode === AcademyAccessMode.required_annually}
          onDownloadCertificate={(userId) => void downloadCertificate(userId)}
          downloadingUserId={downloadingUserId}
          onAddExternalTraining={setTrainingMember}
          onRemoveExternalTraining={removeTraining}
        />
        <ExternalTrainingDialog
          member={trainingMember}
          onClose={() => setTrainingMember(null)}
        />
        <PaginationControls
          className="mt-6"
          currentPage={currentPage}
          totalPages={totalPages}
          labels={paginationLabels}
          renderLink={(page, children) => (
            <Link
              to="/admin-settings/academy"
              search={{ page, search: search || undefined, status }}
            >
              {children}
            </Link>
          )}
        />
      </CardContent>
    </Card>
  );
}
