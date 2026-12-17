import type { DeckStep } from '@ayunis/artifact-sandbox/srcdoc';
import { Button } from '@ayunis/ui/components/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface DeckNavigationBarProps {
  /** 0-based. */
  readonly current: number;
  readonly total: number;
  readonly onStep: (step: DeckStep) => void;
}

/**
 * At the first or last slide, its button only looks disabled: a disabled
 * button would drop the focus, and with it the arrow keys.
 */
export function DeckNavigationBar({
  current,
  total,
  onStep,
}: DeckNavigationBarProps) {
  const { t } = useTranslation('artifacts');
  return (
    <div className="flex items-center justify-center gap-2 border-t px-3 py-1.5">
      <Button
        variant="ghost"
        size="icon"
        aria-disabled={current <= 0}
        className="aria-disabled:opacity-50"
        onClick={() => onStep('previous')}
        aria-label={t('deck.previous')}
        data-testid="deck-previous"
      >
        <ChevronLeft className="size-4" />
      </Button>
      <span
        className="min-w-16 text-center text-xs tabular-nums text-muted-foreground"
        data-testid="deck-position"
      >
        {t('deck.position', { position: current + 1, total })}
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-disabled={current >= total - 1}
        className="aria-disabled:opacity-50"
        onClick={() => onStep('next')}
        aria-label={t('deck.next')}
        data-testid="deck-next"
      >
        <ChevronRight className="size-4" />
      </Button>
    </div>
  );
}
