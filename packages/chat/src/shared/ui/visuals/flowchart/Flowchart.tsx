import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@ayunis/ui/lib/cn';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import { resolvePiiTokens } from '#/shared/lib/markdown/pii-token.ts';
import { CodeCopiedContext } from '#/shared/model/code-copied.ts';
import { CodeCopyAction } from '#/shared/ui/markdown/Codeblock.tsx';
import { usePiiMasks } from '#/shared/ui/markdown/pii-mask-context.tsx';
import PiiText from '#/shared/ui/markdown/PiiText.tsx';
import { Sources, TextVersion } from '#/shared/ui/visuals/beside-drawing.tsx';
import { DrawingPlaceholder } from '#/shared/ui/visuals/DrawingPlaceholder.tsx';
import { SURFACE, VisualTitle } from '#/shared/ui/visuals/visual-parts.tsx';
import { withoutCitations } from './citations';
import { readFlowchart, type FlowchartContent } from './flowchart-content';
import { FlowchartDrawing } from './FlowchartDrawing';
import { layOut, type FlowchartLayout } from './flowchart-layout';
import { FlowchartSteps } from './FlowchartSteps';

interface FlowchartProps {
  readonly lang?: string;
  readonly source: string;
  /** Stands in for a flowchart Mermaid can't read. */
  readonly fallback: ReactNode;
}

/** Loaded with an answer's first flowchart, as Mermaid is large. */
export default function Flowchart({ lang, source, fallback }: FlowchartProps) {
  const { t } = useTranslation('chat');
  const onCodeCopied = useContext(CodeCopiedContext);
  const masks = usePiiMasks();
  const host = useRef<HTMLDivElement>(null);
  const { code, sources } = useMemo(() => withoutCitations(source), [source]);
  const flowchart = useFlowchart(code, host);
  if (flowchart === 'unreadable') return <>{fallback}</>;
  return (
    <>
      <div
        {...NOT_CONTENT}
        ref={host}
        aria-hidden="true"
        className={MEASURING}
      />
      {flowchart ? (
        <div
          lang={lang}
          className={cn(SURFACE, 'my-4 flex flex-col gap-2 p-4')}
          data-testid="visual-flowchart"
        >
          <div className="flex min-h-8 items-start justify-between gap-3">
            {flowchart.content.title && (
              <VisualTitle>
                <PiiText>{flowchart.content.title}</PiiText>
              </VisualTitle>
            )}
            <div {...NOT_CONTENT} className="-my-0.5 -mr-1.5 ml-auto">
              <CodeCopyAction
                code={resolvePiiTokens(code, masks)}
                label={t('chat.visuals.copyFlowchart')}
                onCopied={onCodeCopied}
              />
            </div>
          </div>
          <FlowchartDrawing {...flowchart} />
          <TextVersion>
            <FlowchartSteps content={flowchart.content} />
          </TextVersion>
          <Sources sources={sources} />
        </div>
      ) : (
        <DrawingPlaceholder shape="flowchart" />
      )}
    </>
  );
}

/** On the page, for Mermaid to measure text, but neither seen nor in the way. */
const MEASURING = 'invisible absolute size-0 overflow-hidden text-sm';

interface ReadyFlowchart {
  readonly content: FlowchartContent;
  readonly layout: FlowchartLayout;
}

function useFlowchart(
  code: string,
  host: RefObject<HTMLDivElement | null>,
): ReadyFlowchart | 'unreadable' | undefined {
  const masks = usePiiMasks();
  const [flowchart, setFlowchart] = useState<ReadyFlowchart | 'unreadable'>();
  useEffect(() => {
    let isCurrent = true;
    const prepare = async () => {
      const content = await readFlowchart(code);
      if (!content || !host.current) return 'unreadable';
      return { content, layout: await layOut(content, masks, host.current) };
    };
    void prepare()
      .catch(() => 'unreadable' as const)
      .then((prepared) => {
        if (isCurrent) setFlowchart(prepared);
      });
    return () => {
      isCurrent = false;
    };
  }, [code, masks, host]);
  return flowchart;
}
