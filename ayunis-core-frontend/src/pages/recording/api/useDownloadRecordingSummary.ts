import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { recordingSummaryControllerExport } from '@ayunis/api-client/endpoints';
import type { RecordingSummaryExportFormat } from '@ayunis/api-client/schemas';
import { trackOpenPanelEvent } from '@/shared/lib/openpanel-events';
import { saveBlobAs } from '@/shared/lib/save-blob-as';
import { showError } from '@/shared/lib/toast';

/** Saves the generated summary as a Word or PDF file named after the recording. */
export function useDownloadRecordingSummary(
  recordingId: string,
  recordingName: string,
) {
  const { t } = useTranslation('recordings');
  const [isDownloading, setIsDownloading] = useState(false);

  const download = async (format: RecordingSummaryExportFormat) => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      const file = await recordingSummaryControllerExport(recordingId, {
        format,
      });
      saveBlobAs(file, `${recordingName}.${format}`);
      trackOpenPanelEvent('productive_outcome', {
        outcome_type: 'summary_exported',
        output_type: 'recording_summary',
        origin: 'recording',
        format,
      });
    } catch {
      showError(t('detail.summary.download.error'));
    } finally {
      setIsDownloading(false);
    }
  };

  return { download, isDownloading };
}
