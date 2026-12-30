import { Children, isValidElement, lazy, type ReactNode } from 'react';
import type { ExtraProps } from 'react-markdown';
import { cn } from '@ayunis/ui/lib/cn';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import { usePiiMasks } from '#/shared/ui/markdown/pii-mask-context.tsx';
import SourceCitationInline from '#/shared/ui/markdown/SourceCitationInline.tsx';
import UrlReferenceInline from '#/shared/ui/markdown/UrlReferenceInline.tsx';
import { WithoutControlsContext } from '#/shared/ui/markdown/without-controls-context.ts';
import { chartContent, type ChartSource } from './chart-content';
import { ChartPlaceholder } from './ChartPlaceholder';
import type { VisualProps } from './visual-element';
import {
  CHART_SURFACE,
  CONTENT,
  VisualBody,
  VisualTitle,
} from './visual-parts';
import { VisualBoundary } from './VisualBoundary';

const ChartDrawing = lazy(() => import('./ChartDrawing'));

export function VisualChart({
  type,
  node,
  children,
}: VisualProps<'visual-chart'> & ExtraProps) {
  const masks = usePiiMasks();
  if (!node) return null;
  const content = chartContent(node, masks);
  const parts = Children.toArray(children);
  const part = (component: unknown) =>
    parts.find((child) => isValidElement(child) && child.type === component);
  const title = part(VisualTitle);
  const table = part(VisualChartData);
  const body = part(VisualBody);
  return (
    <div className="relative my-4" data-testid="visual-chart">
      <VisualBoundary
        loading={<ChartPlaceholder {...NOT_CONTENT} aria-hidden="true" />}
        fallback={[title, table, body]}
      >
        <ChartDrawing
          fluid
          className={cn(CHART_SURFACE, 'my-0 shadow-none')}
          type={type}
          content={content}
          title={title}
          plainTitle={content.title}
          textVersion={<TextVersion>{table}</TextVersion>}
          footer={
            (body ?? content.sources.length > 0) && (
              <div className={cn(CONTENT, 'text-muted-foreground')}>
                {body}
                <Sources sources={content.sources} />
              </div>
            )
          }
        />
      </VisualBoundary>
    </div>
  );
}

export function VisualChartData({
  children,
}: VisualProps<'visual-chart-data'>) {
  return <>{children}</>;
}

/** Only for copying, reading aloud and screen readers. */
function TextVersion({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <WithoutControlsContext.Provider value={true}>
      <div className="sr-only">{children}</div>
    </WithoutControlsContext.Provider>
  );
}

function Sources({ sources }: Readonly<{ sources: readonly ChartSource[] }>) {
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
