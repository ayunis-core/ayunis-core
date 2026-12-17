import { useTranslation } from 'react-i18next';
import { AlertCircle, ChevronDown, Loader2, Plus } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import type { RecordingSummaryStateDto } from '@ayunis/api-client/schemas';

/** Picks the set of minutes the Summary tab shows, or adds one. */
export function RecordingSummarySwitcher({
  summaries,
  selected,
  onSelect,
  onAdd,
}: Readonly<{
  summaries: RecordingSummaryStateDto[];
  selected: RecordingSummaryStateDto;
  onSelect: (summaryId: string) => void;
  /** Absent when the user cannot add minutes. */
  onAdd?: () => void;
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
        {onAdd ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={onAdd}
              data-testid="recording-summary-switcher-add"
            >
              <Plus />
              {t('detail.summary.add.action')}
            </DropdownMenuItem>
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
      {t('detail.summary.builtInTemplate')}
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
