import type { KeyboardEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { cn } from '@ayunis/ui/lib/cn';
import { SearchField } from '@/shared/ui/search-field';

export function RecordingTranscriptSearch({
  query,
  onQueryChange,
  total,
  active,
  onNext,
  onPrevious,
}: Readonly<{
  query: string;
  onQueryChange: (query: string) => void;
  total: number;
  active: number | null;
  onNext: () => void;
  onPrevious: () => void;
}>) {
  const { t } = useTranslation('recordings');
  const hasQuery = query.trim() !== '';

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (event.shiftKey) onPrevious();
    else onNext();
  };

  return (
    <div className="flex items-center">
      <SearchField
        leadingIcon
        wrapperClassName="flex-1"
        className="pl-10"
        placeholder={t('detail.transcript.search.placeholder')}
        aria-label={t('detail.transcript.search.placeholder')}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={handleKeyDown}
        data-testid="recording-transcript-search"
      />
      {/* The column grows from 0fr, so the field slides aside instead of jumping. */}
      <div
        className={cn(
          'grid transition-[grid-template-columns,opacity] duration-200 ease-out motion-reduce:transition-none',
          hasQuery
            ? 'grid-cols-[1fr] opacity-100'
            : 'grid-cols-[0fr] opacity-0',
        )}
        inert={!hasQuery}
      >
        <div className="flex min-w-0 items-center gap-1 overflow-hidden p-1 pl-2">
          <span
            className="px-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums"
            aria-live="polite"
            data-testid="recording-transcript-search-count"
          >
            {active === null ? 0 : active + 1}/{total}
          </span>
          <StepButton
            label={t('detail.transcript.search.previous')}
            disabled={total === 0}
            onClick={onPrevious}
            testId="recording-transcript-search-previous"
          >
            <ChevronUp />
          </StepButton>
          <StepButton
            label={t('detail.transcript.search.next')}
            disabled={total === 0}
            onClick={onNext}
            testId="recording-transcript-search-next"
          >
            <ChevronDown />
          </StepButton>
        </div>
      </div>
    </div>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  testId,
  children,
}: Readonly<{
  label: string;
  disabled: boolean;
  onClick: () => void;
  testId: string;
  children: ReactNode;
}>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* A disabled button gets no pointer events; the span keeps the tooltip. */}
        <span className="inline-flex">
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
            data-testid={testId}
          >
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
