import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminUserExportsControllerExportOrgMembers } from '@ayunis/api-client';
import { saveBlobAs } from '@/shared/lib/save-blob-as';
import { showError } from '@/shared/lib/toast';
import extractErrorData from '@/shared/api/extract-error-data';

export function useExportOrgMembers() {
  const { t } = useTranslation('admin-settings-users');
  const exportInProgress = useRef(false);
  const [isExporting, setIsExporting] = useState(false);

  const exportMembers = useCallback(async () => {
    if (exportInProgress.current) return;
    exportInProgress.current = true;
    setIsExporting(true);
    try {
      const data = await adminUserExportsControllerExportOrgMembers();
      saveBlobAs(data, t('export.fileName'));
    } catch (error) {
      showError(t(exportErrorKey(error)));
    } finally {
      exportInProgress.current = false;
      setIsExporting(false);
    }
  }, [t]);

  return { exportMembers, isExporting };
}

function exportErrorKey(error: unknown) {
  try {
    const { status } = extractErrorData(error);
    return status === 429 ? 'export.rateLimited' : 'export.error';
  } catch {
    return 'export.error';
  }
}
