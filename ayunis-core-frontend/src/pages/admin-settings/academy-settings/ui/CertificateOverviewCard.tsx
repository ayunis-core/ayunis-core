import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { SearchPagination } from '@/widgets/pagination';
import type {
  CertificateValidityStatus,
  OrgCertificateStatusResponseDto,
  PaginationDto,
} from '@ayunis/api-client/schemas';
import { AcademyAccessMode } from '@ayunis/api-client/schemas';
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
        {totalPages > 1 && (
          <SearchPagination
            currentPage={currentPage}
            totalPages={totalPages}
            to="/admin-settings/academy"
            search={search}
            extraSearchParams={{ status }}
          />
        )}
      </CardContent>
    </Card>
  );
}
