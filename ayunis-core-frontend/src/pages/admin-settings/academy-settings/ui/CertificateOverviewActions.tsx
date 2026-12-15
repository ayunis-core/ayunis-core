import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import type { CertificateValidityStatus } from '@ayunis/api-client/schemas';
import { ExternalTrainingImport } from './ExternalTrainingImport';
import { useExportCertificateOverview } from '@/pages/admin-settings/academy-settings/api/useExportCertificateOverview';

interface CertificateOverviewActionsProps {
  /** Members matching the current filters, across all pages. */
  total: number;
  search?: string;
  status?: CertificateValidityStatus;
}

export function CertificateOverviewActions({
  total,
  search,
  status,
}: Readonly<CertificateOverviewActionsProps>) {
  const { t } = useTranslation('admin-settings-academy');
  const { exportOverview, isExporting } = useExportCertificateOverview({
    search,
    status,
  });

  return (
    <div className="flex gap-2">
      <ExternalTrainingImport />
      <Button
        size="sm"
        variant="outline"
        onClick={() => void exportOverview()}
        disabled={isExporting || total === 0}
        data-testid="academy-overview-export"
      >
        <Download />
        {isExporting
          ? t('overview.export.loading')
          : t('overview.export.button')}
      </Button>
    </div>
  );
}
