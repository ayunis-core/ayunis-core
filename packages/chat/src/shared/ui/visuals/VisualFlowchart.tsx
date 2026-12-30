import { lazy } from 'react';
import { DrawingPlaceholder } from './DrawingPlaceholder';
import type { VisualProps } from './visual-element';
import { VisualBoundary } from './VisualBoundary';

const Flowchart = lazy(() => import('./flowchart/Flowchart'));

/** What can't be drawn stays the code block it is. */
export function VisualFlowchart({
  lang,
  source,
  children,
}: VisualProps<'visual-flowchart'>) {
  return (
    <VisualBoundary
      key={source}
      loading={<DrawingPlaceholder shape="flowchart" />}
      fallback={children}
    >
      <Flowchart lang={lang} source={source} fallback={children} />
    </VisualBoundary>
  );
}
