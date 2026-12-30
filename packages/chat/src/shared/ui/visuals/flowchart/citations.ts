import { splitLegalMarkers } from '#/shared/lib/markdown/legal-marker.ts';
import { protectUrlReferences } from '#/shared/lib/markdown/rehype-url-references.ts';
import { splitSourceCitationMarkers } from '#/shared/lib/markdown/source-citation.ts';
import type { VisualSource } from '#/shared/ui/visuals/beside-drawing.tsx';

/**
 * Takes the citations out of a flowchart's code, whose braces Mermaid can't
 * parse. Cited laws stay as text, sources go below the drawing.
 */
export function withoutCitations(source: string): {
  code: string;
  sources: VisualSource[];
} {
  const sources = new Map<string, VisualSource>();
  const { markdown, references } = protectUrlReferences(source);
  let code = splitSourceCitationMarkers(markdown)
    .map((part) => {
      if (part.kind === 'text') return part.text;
      sources.set(part.citation.chunkId + part.citation.label, part);
      return '';
    })
    .join('');
  references.forEach(({ url, hostname }, token) => {
    sources.set(url, { href: url, label: hostname });
    code = code.replaceAll(token, '');
  });
  return {
    code: splitLegalMarkers(code)
      .map((part) => (part.kind === 'text' ? part.text : part.reference.label))
      .join(''),
    sources: [...sources.values()],
  };
}
