import { useTranslation } from 'react-i18next';
import { ChevronDown, Download, FileText, Loader2 } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import { useDownloadRecordingSummary } from '@/pages/recording/api';

export function RecordingSummaryDownloadMenu({
  recordingId,
  summaryId,
  recordingName,
}: Readonly<{
  recordingId: string;
  summaryId: string;
  recordingName: string;
}>) {
  const { t } = useTranslation('recordings');
  const { download, isDownloading } = useDownloadRecordingSummary(
    recordingId,
    summaryId,
    recordingName,
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-busy={isDownloading}
          data-testid="recording-summary-download"
        >
          {isDownloading ? <Loader2 className="animate-spin" /> : <Download />}
          {t('detail.summary.download.action')}
          <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          data-testid="recording-summary-download-docx"
          onSelect={() => void download('docx')}
        >
          <FileText />
          <span>{t('detail.summary.download.word')}</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          data-testid="recording-summary-download-pdf"
          onSelect={() => void download('pdf')}
        >
          <FileText />
          <span>{t('detail.summary.download.pdf')}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
