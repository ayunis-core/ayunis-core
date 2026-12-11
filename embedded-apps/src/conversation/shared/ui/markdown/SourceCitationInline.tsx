import type { SourceCitation } from '@/conversation/shared/lib/markdown/source-citation.ts';
import { useSourceCitationClick } from '@/conversation/shared/ui/markdown/source-citation-context';

interface SourceCitationInlineProps {
  readonly citation: SourceCitation;
}

export default function SourceCitationInline({
  citation,
}: SourceCitationInlineProps) {
  const onCitationClick = useSourceCitationClick();

  if (!onCitationClick) {
    return (
      <span data-speech-text="">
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
      className="bg-muted text-foreground px-1 py-0.5 rounded font-medium underline underline-offset-2 cursor-pointer hover:bg-muted/70"
      onClick={() => onCitationClick(citation)}
    >
      {citation.label}
    </button>
  );
}
