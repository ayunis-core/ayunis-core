import { useContext } from 'react';
import { cn } from '@ayunis/ui/lib/cn';
import type { SourceCitation } from '#/shared/lib/markdown/source-citation.ts';
import { InsideButtonContext } from './inside-button-context';
import { useSourceCitationClick } from './source-citation-context';

interface SourceCitationInlineProps {
  readonly citation: SourceCitation;
  readonly className?: string;
}

/**
 * A cited source; opens its passage through the surrounding provider, or
 * stays its literal token without one.
 */
export default function SourceCitationInline({
  citation,
  className,
}: SourceCitationInlineProps) {
  const onCitationClick = useSourceCitationClick();
  const insideButton = useContext(InsideButtonContext);
  if (insideButton) return null;

  if (!onCitationClick) {
    return (
      <span className={className} data-speech-text="" data-message-text="">
        {`{{source:${citation.chunkId}|${citation.label}}}`}
      </span>
    );
  }

  return (
    <button
      type="button"
      data-testid="source-citation"
      data-source-chunk-id={citation.chunkId}
      data-speech-text=""
      data-message-text=""
      className={cn(
        'bg-muted text-foreground px-1 py-0.5 rounded font-medium underline underline-offset-2 cursor-pointer hover:bg-muted/70',
        className,
      )}
      onClick={() => onCitationClick(citation)}
    >
      {citation.label}
    </button>
  );
}
