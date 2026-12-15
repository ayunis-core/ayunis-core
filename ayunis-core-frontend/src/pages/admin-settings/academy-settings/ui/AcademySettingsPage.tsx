import { useTranslation } from 'react-i18next';
import type {
  AcademyAccessMode,
  CertificateValidityStatus,
  OrgCertificateStatusResponseDto,
  PaginationDto,
} from '@ayunis/api-client/schemas';
import SettingsLayout from '@/pages/admin-settings/admin-settings-layout';
import { AcademyRequirementCard } from './AcademyRequirementCard';
import { CertificateOverviewActions } from './CertificateOverviewActions';
import { CertificateOverviewCard } from './CertificateOverviewCard';

interface AcademySettingsPageProps {
  certificates: OrgCertificateStatusResponseDto[];
  pagination: PaginationDto;
  /** From the loader, so it describes the same snapshot as the rows. */
  mode: AcademyAccessMode;
  currentPage: number;
  search?: string;
  status?: CertificateValidityStatus;
}

export function AcademySettingsPage({
  certificates,
  pagination,
  mode,
  currentPage,
  search,
  status,
}: Readonly<AcademySettingsPageProps>) {
  const { t: tLayout } = useTranslation('admin-settings-layout');

  return (
    <SettingsLayout
      title={tLayout('layout.academy')}
      action={
        <CertificateOverviewActions
          total={pagination.total ?? 0}
          search={search}
          status={status}
        />
      }
    >
      <div className="space-y-4">
        <AcademyRequirementCard />
        <CertificateOverviewCard
          entries={certificates}
          pagination={pagination}
          mode={mode}
          currentPage={currentPage}
          search={search}
          status={status}
        />
      </div>
    </SettingsLayout>
  );
}
