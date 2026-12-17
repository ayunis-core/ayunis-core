import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ChevronDown, Loader2, Plus } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import type { RecordingSummaryStateDto } from '@ayunis/api-client/schemas';
import { recordingSummaryName } from '@/pages/recording/lib/recording-summary-templates';

/** Picks the set of minutes the Summary tab shows, or adds one from a template. */
export function RecordingSummarySwitcher({
  summaries,
  selected,
  onSelect,
  addItems,
}: Readonly<{
  summaries: RecordingSummaryStateDto[];
  selected: RecordingSummaryStateDto;
  onSelect: (summaryId: string) => void;
  /** The templates to add minutes from; absent when the user cannot add minutes. */
  addItems?: ReactNode;
}>) {
  const { t } = useTranslation('recordings');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="max-w-72"
          data-testid="recording-summary-switcher"
        >
          <SummaryLabel summary={selected} />
          <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup value={selected.id} onValueChange={onSelect}>
          {summaries.map((summary) => (
            <DropdownMenuRadioItem
              key={summary.id}
              value={summary.id}
              data-testid="recording-summary-switcher-item"
              data-summary-id={summary.id}
              data-summary-status={summary.status}
            >
              <SummaryLabel summary={summary} />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {addItems ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger data-testid="recording-summary-switcher-add">
                <Plus />
                {t('detail.summary.add.action')}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="max-h-80 overflow-y-auto">
                {addItems}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SummaryLabel({
  summary,
}: Readonly<{ summary: RecordingSummaryStateDto }>) {
  const { t } = useTranslation('recordings');
  return (
    <>
      <span className="truncate">{recordingSummaryName(summary, t)}</span>
      {summary.status === 'summarizing' ? (
        <Loader2
          className="animate-spin text-muted-foreground"
          aria-label={t('detail.summary.status.summarizing')}
        />
      ) : null}
      {summary.status === 'failed' ? (
        <AlertCircle
          className="text-destructive"
          aria-label={t('detail.summary.status.failed')}
        />
      ) : null}
    </>
  );
}
