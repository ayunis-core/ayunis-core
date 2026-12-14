import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { useExportOrgMembers } from '@/pages/admin-settings/users-settings/api/useExportOrgMembers';

export default function ExportMembersButton() {
  const { t } = useTranslation('admin-settings-users');
  const { exportMembers, isExporting } = useExportOrgMembers();

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => void exportMembers()}
      disabled={isExporting}
      data-testid="users-export"
    >
      <Download />
      {isExporting ? t('export.loading') : t('export.button')}
    </Button>
  );
}
