import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { recordingSummaryControllerExport } from '@ayunis/api-client/endpoints';
import type { RecordingSummaryExportFormat } from '@ayunis/api-client/schemas';
import { saveBlobAs } from '@/shared/lib/save-blob-as';
import { showError } from '@/shared/lib/toast';

/** Saves generated minutes as a Word or PDF file named after the recording. */
export function useDownloadRecordingSummary(
  recordingId: string,
  summaryId: string,
  recordingName: string,
) {
  const { t } = useTranslation('recordings');
  const [isDownloading, setIsDownloading] = useState(false);

  const download = async (format: RecordingSummaryExportFormat) => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      const file = await recordingSummaryControllerExport(
        recordingId,
        summaryId,
        { format },
      );
      saveBlobAs(file, `${recordingName}.${format}`);
    } catch {
      showError(t('detail.summary.download.error'));
    } finally {
      setIsDownloading(false);
    }
  };

  return { download, isDownloading };
}
