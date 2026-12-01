import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { useRecordingSummary } from '@/pages/recording/api';
import { showError, showSuccess } from '@/shared/lib/toast';

/**
 * Copies the summary as formatted HTML for pasting into documents and mails,
 * with its Markdown as the plain-text alternative, as the chat copies answers.
 */
export function RecordingSummaryCopyButton({
  recordingId,
  renderedRef,
}: Readonly<{
  recordingId: string;
  renderedRef: RefObject<HTMLDivElement | null>;
}>) {
  const { t } = useTranslation('recordings');
  const { t: tCommon } = useTranslation('common');
  const { content } = useRecordingSummary(recordingId, true);

  const copy = async () => {
    if (!content) return;
    try {
      await writeToClipboard(content, renderedRef.current?.innerHTML);
      showSuccess(tCommon('common.copy.success'));
    } catch {
      showError(tCommon('common.copy.error'));
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void copy()}
      disabled={!content}
      data-testid="recording-summary-copy"
    >
      <Copy />
      {t('detail.summary.copy')}
    </Button>
  );
}

async function writeToClipboard(text: string, html: string | undefined) {
  if (!html) {
    await navigator.clipboard.writeText(text);
    return;
  }
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' }),
      }),
    ]);
  } catch {
    await navigator.clipboard.writeText(text);
  }
}
