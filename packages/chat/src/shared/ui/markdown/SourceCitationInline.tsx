import type { SourceCitation } from '#/shared/lib/markdown/source-citation.ts';
import { resolvePiiTokens } from '#/shared/lib/markdown/pii-token.ts';
import PiiText from './PiiText';
import { usePiiMasks } from './pii-mask-context';
import { useSourceCitationClick } from './source-citation-context';

interface SourceCitationInlineProps {
  readonly citation: SourceCitation;
}

export default function SourceCitationInline({
  citation,
}: SourceCitationInlineProps) {
  const onCitationClick = useSourceCitationClick();
  const masks = usePiiMasks();

  if (!onCitationClick) {
    return (
      <span data-speech-text="">
        {`{{source:${citation.chunkId}|`}
        <PiiText>{citation.label}</PiiText>
        {'}}'}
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
      {resolvePiiTokens(citation.label, masks)}
    </button>
  );
}
