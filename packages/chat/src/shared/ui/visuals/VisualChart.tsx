import { Children, isValidElement, lazy } from 'react';
import type { ExtraProps } from 'react-markdown';
import { cn } from '@ayunis/ui/lib/cn';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import { usePiiMasks } from '#/shared/ui/markdown/pii-mask-context.tsx';
import { chartContent } from './chart-content';
import { ChartPlaceholder } from './ChartPlaceholder';
import { Sources, TextVersion } from './beside-drawing';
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
  lang,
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
    <div lang={lang} className="relative my-4" data-testid="visual-chart">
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
