import { useId } from 'react';
import type { VisualTone } from '@ayunis/visual-answers';
import { cn } from '@ayunis/ui/lib/cn';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import PiiText from '#/shared/ui/markdown/PiiText.tsx';
import { WithoutControlsContext } from '#/shared/ui/markdown/without-controls-context.ts';
import { HYPHENATED, TONES } from '#/shared/ui/visuals/visual-parts.tsx';
import type { FlowchartContent, FlowchartStep } from './flowchart-content';
import type { FlowchartLayout, FlowchartLine } from './flowchart-layout';

interface FlowchartDrawingProps {
  readonly content: FlowchartContent;
  readonly layout: FlowchartLayout;
}

/** Mermaid's arrangement in the design of the chat, whose colours follow the theme. */
export function FlowchartDrawing({ content, layout }: FlowchartDrawingProps) {
  const { width, height } = layout;
  return (
    <WithoutControlsContext.Provider value={true}>
      <div
        {...NOT_CONTENT}
        aria-hidden="true"
        className="-mx-4 overflow-x-auto"
      >
        <div className="mx-auto w-fit px-4">
          <div className={cn(HYPHENATED, 'relative')} style={{ width, height }}>
            {content.groups.map(({ id, title }, index) => (
              <div
                key={id}
                style={layout.groups.get(index)}
                className="absolute rounded-lg border border-border bg-fill px-3 py-1.5 text-xs font-medium text-muted-foreground"
              >
                <PiiText>{title}</PiiText>
              </div>
            ))}
            <Lines {...layout} />
            {content.connections.map(({ label }, index) => {
              const box = layout.labels.get(index);
              return (
                label &&
                box && (
                  <div
                    key={index}
                    style={box}
                    className="absolute flex items-center justify-center rounded bg-surface text-center text-xs leading-4 text-muted-foreground"
                  >
                    <span>
                      <PiiText>{label}</PiiText>
                    </span>
                  </div>
                )
              );
            })}
            {content.steps.map((step, index) => (
              <Step key={step.id} step={step} style={layout.steps.get(index)} />
            ))}
          </div>
        </div>
      </div>
    </WithoutControlsContext.Provider>
  );
}

const SHAPES: Readonly<Record<FlowchartStep['kind'], string>> = {
  step: 'rounded-lg',
  decision:
    '[clip-path:polygon(0.75rem_0,calc(100%-0.75rem)_0,100%_50%,calc(100%-0.75rem)_100%,0.75rem_100%,0_50%)]',
  end: 'rounded-full',
};
const UNTINTED =
  'border border-input bg-surface text-foreground [&>:not(:first-child)]:text-muted-foreground';

function Step({
  step: { kind, title, details, tone },
  style,
}: Readonly<{ step: FlowchartStep; style?: React.CSSProperties }>) {
  const defaultTone: VisualTone | undefined =
    kind === 'decision' ? 'info' : undefined;
  const shown = tone ?? defaultTone;
  return (
    <div
      data-testid="flowchart-step"
      style={style}
      className={cn(
        'absolute flex flex-col items-center justify-center px-2 text-center',
        SHAPES[kind],
        shown ? TONES[shown] : UNTINTED,
      )}
    >
      <div className="max-w-full text-sm leading-[1.125rem] font-semibold">
        <PiiText>{title}</PiiText>
      </div>
      {details.map((detail, index) => (
        <div key={index} className="max-w-full text-xs leading-4">
          <PiiText>{detail}</PiiText>
        </div>
      ))}
    </div>
  );
}

function Lines({ width, height, lines }: FlowchartLayout) {
  const head = useId();
  return (
    <svg
      width={width}
      height={height}
      className="absolute inset-0 text-muted-foreground/70"
    >
      <marker
        id={head}
        viewBox="0 0 10 10"
        refX="5"
        refY="5"
        markerWidth="8"
        markerHeight="8"
        markerUnits="userSpaceOnUse"
        orient="auto-start-reverse"
      >
        <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
      </marker>
      {lines.map((line, index) => (
        <Line key={index} {...line} head={`url(#${head})`} />
      ))}
    </svg>
  );
}

function Line({
  path,
  left,
  top,
  isDotted,
  hasStartHead,
  hasEndHead,
  head,
}: FlowchartLine & { readonly head: string }) {
  return (
    <path
      d={path}
      transform={`translate(${left} ${top})`}
      fill="none"
      stroke="currentColor"
      strokeDasharray={isDotted ? '3 4' : undefined}
      markerStart={hasStartHead ? head : undefined}
      markerEnd={hasEndHead ? head : undefined}
    />
  );
}
