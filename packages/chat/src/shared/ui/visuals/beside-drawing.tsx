import type { ReactNode } from 'react';
import type { SourceCitation } from '#/shared/lib/markdown/source-citation.ts';
import SourceCitationInline from '#/shared/ui/markdown/SourceCitationInline.tsx';
import UrlReferenceInline from '#/shared/ui/markdown/UrlReferenceInline.tsx';
import { WithoutControlsContext } from '#/shared/ui/markdown/without-controls-context.ts';

export type VisualSource =
  | { readonly citation: SourceCitation }
  | { readonly href: string; readonly label: string };

/** Only for copying, reading aloud and screen readers. */
export function TextVersion({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <WithoutControlsContext.Provider value={true}>
      <div className="sr-only">{children}</div>
    </WithoutControlsContext.Provider>
  );
}

/** What a drawing cites, below it. */
export function Sources({
  sources,
}: Readonly<{ sources: readonly VisualSource[] }>) {
  if (sources.length === 0) return null;
  return (
    <p className="flex flex-wrap gap-1.5">
      {sources.map((source) =>
        'citation' in source ? (
          <SourceCitationInline
            key={source.citation.chunkId + source.citation.label}
            citation={source.citation}
          />
        ) : (
          <UrlReferenceInline key={source.href} href={source.href}>
            {source.label}
          </UrlReferenceInline>
        ),
      )}
    </p>
  );
}
