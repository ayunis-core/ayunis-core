import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { useRecordingSummary } from '@/pages/recording/api';
import { trackOpenPanelEvent } from '@/shared/lib/openpanel-events';
import { showError, showSuccess } from '@/shared/lib/toast';
import {
  resolveSpeakerTokens,
  SUGGESTED_SPEAKER_MARKER_ATTRIBUTE,
} from '@/widgets/markdown';

/**
 * Copies the summary as formatted HTML for pasting into documents and mails,
 * with its Markdown as the plain-text alternative, as the chat copies answers.
 * Both name the speakers as the page shows them, without the sparkle of a
 * suggested name.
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
  const { t: tChat } = useTranslation('chat');
  const { content, speakers } = useRecordingSummary(recordingId, true);

  const copy = async () => {
    if (!content) return;
    const text = resolveSpeakerTokens(
      content,
      (number) =>
        speakers.find((speaker) => speaker.number === number)?.name ??
        tChat('chat.speaker.unnamed', { number }),
    );
    try {
      await writeToClipboard(text, copyableHtml(renderedRef.current));
      trackOpenPanelEvent('productive_outcome', {
        outcome_type: 'summary_copied',
        output_type: 'recording_summary',
        origin: 'recording',
      });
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

function copyableHtml(rendered: HTMLElement | null): string | undefined {
  if (!rendered) return undefined;
  const clone = rendered.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll(`[${SUGGESTED_SPEAKER_MARKER_ATTRIBUTE}]`)
    .forEach((marker) => marker.remove());
  return clone.innerHTML;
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
