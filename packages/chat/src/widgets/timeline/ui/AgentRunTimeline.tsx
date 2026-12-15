import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleCheck } from 'lucide-react';
import {
  Accordion,
  AccordionItem,
  AccordionContent,
  AccordionTrigger,
} from '@ayunis/ui/components/accordion';
import type {
  TimelineStep,
  AgentRunBlock,
  AgentRunUnit,
  InlineToolRunBlock,
  ToolTimelineStep,
} from '#/widgets/timeline/model/types.ts';
import { Markdown } from '#/shared/ui/markdown/index.ts';
import { Trace } from './Trace';
import AgentRunTimelineRow from './AgentRunTimelineRow';
import { renderRichToolCard } from './render-rich-tool-card';
import { getArtifactToolTarget } from '#/widgets/timeline/lib/artifact-tool-target.ts';
import {
  type ToolCallConfirmation,
  useToolCallConfirmation,
} from '#/widgets/timeline/model/tool-call-confirmation.ts';

import {
  TimelinePresentationContext,
  useTimelinePresentation,
  DEFAULT_TIMELINE_PRESENTATION,
  type TimelinePresentation,
} from '#/widgets/timeline/model/timeline-presentation.tsx';

export interface AgentRunTimelineProps {
  unit: AgentRunUnit;
  presentation?: TimelinePresentation;
  threadId?: string;
  onOpenArtifact?: (artifactId: string) => void;
}

export default function AgentRunTimeline({
  unit,
  presentation = DEFAULT_TIMELINE_PRESENTATION,
  threadId,
  onOpenArtifact,
}: Readonly<AgentRunTimelineProps>) {
  const showPendingContinuation =
    unit.isStreaming &&
    unit.blocks.at(-1)?.kind !== 'text' &&
    !unit.blocks.some(hasInProgressStep);

  return (
    <TimelinePresentationContext.Provider value={presentation}>
      {/* translate="no" while streaming: browser page translation rewrites
    text nodes mid-stream, freezing each paragraph at its first chunk. */}
      <div
        className="flex flex-col gap-3 w-full"
        translate={unit.isStreaming ? 'no' : undefined}
      >
        {unit.blocks.map((block, index) => (
          <RunBlock
            key={block.key}
            block={block}
            index={index}
            isStreaming={unit.isStreaming && index === unit.blocks.length - 1}
            hasFollowingText={unit.blocks
              .slice(index + 1)
              .some((candidate) => candidate.kind === 'text')}
            threadId={threadId}
            onOpenArtifact={onOpenArtifact}
          />
        ))}
        {showPendingContinuation && presentation.pendingIndicator}
      </div>
    </TimelinePresentationContext.Provider>
  );
}

function hasInProgressStep(block: AgentRunBlock): boolean {
  if (block.kind === 'activity' || block.kind === 'rich-tool') {
    return block.steps.some((step) => step.status === 'in_progress');
  }
  return block.kind === 'pending-tool' && block.step.status === 'in_progress';
}

interface RunBlockProps {
  block: AgentRunBlock;
  index: number;
  /** True only for the block the streaming run is currently writing. */
  isStreaming: boolean;
  hasFollowingText: boolean;
  threadId?: string;
  onOpenArtifact?: (artifactId: string) => void;
}

const RunBlock = memo(function RunBlock({
  block,
  index,
  isStreaming,
  hasFollowingText,
  threadId,
  onOpenArtifact,
}: Readonly<RunBlockProps>) {
  if (block.kind === 'activity') {
    const [step] = block.steps;
    if (block.steps.length === 1 && step.kind === 'tool') {
      return <AgentRunTimelineRow step={step} />;
    }
    return (
      <ActivityBlock steps={block.steps} hasFollowingText={hasFollowingText} />
    );
  }
  if (block.kind === 'routine-finished') {
    return <RoutineFinishedMarker />;
  }
  if (block.kind === 'rich-tool' || block.kind === 'pending-tool') {
    return (
      <InlineToolBlock
        block={block}
        index={index}
        hasFollowingText={hasFollowingText}
        threadId={threadId}
        onOpenArtifact={onOpenArtifact}
      />
    );
  }
  return <AnswerText text={block.content.text} isStreaming={isStreaming} />;
});

function AnswerText({
  text,
  isStreaming,
}: Readonly<{ text: string; isStreaming: boolean }>) {
  const { onCodeCopied } = useTimelinePresentation();
  return (
    <div data-copyable="true">
      <Markdown
        isStreaming={isStreaming}
        onCodeCopied={onCodeCopied}
        renderLegalReferences
        renderSourceCitations
        renderUrlReferences
      >
        {text}
      </Markdown>
    </div>
  );
}

function RoutineFinishedMarker() {
  const { t } = useTranslation('chat');
  return (
    <div
      className="flex items-center gap-2 text-sm text-muted-foreground"
      data-testid="routine-finished"
    >
      <CircleCheck className="size-4 text-brand" />
      <span>{t('chat.routine.finished')}</span>
    </div>
  );
}

function ActivityBlock({
  steps,
  hasFollowingText,
}: Readonly<{ steps: TimelineStep[]; hasFollowingText: boolean }>) {
  const { t } = useTranslation('chat');
  const isActive = steps.some((step) => step.status === 'in_progress');
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const [previousHasFollowingText, setPreviousHasFollowingText] =
    useState(hasFollowingText);
  if (previousHasFollowingText !== hasFollowingText) {
    setPreviousHasFollowingText(hasFollowingText);
    setUserOpen(null);
  }
  const open = userOpen ?? !hasFollowingText;
  const headerLabel = isActive
    ? t('chat.timeline.working')
    : t('chat.timeline.summary', { count: steps.length });

  return (
    <Accordion
      type="single"
      collapsible
      value={open ? 'steps' : ''}
      onValueChange={(value) => setUserOpen(value === 'steps')}
    >
      <AccordionItem value="steps">
        <AccordionTrigger className="flex-none items-center gap-1.5 py-1 font-normal text-muted-foreground hover:text-foreground hover:no-underline [&>svg]:size-3.5 [&>svg]:translate-y-0 [&>svg]:-rotate-90 [&[data-state=open]>svg]:rotate-0">
          <span className={isActive ? 'chat-progress-shimmer' : undefined}>
            {headerLabel}
          </span>
        </AccordionTrigger>
        <AccordionContent className="pb-0 pt-1">
          <div className="ml-2 border-l border-border pl-4">
            <Trace>
              {steps.map((step) => (
                <AgentRunTimelineRow key={step.key} step={step} />
              ))}
            </Trace>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

interface InlineToolBlockProps {
  block: InlineToolRunBlock;
  hasFollowingText: boolean;
  index: number;
  threadId?: string;
  onOpenArtifact?: (artifactId: string) => void;
}

function InlineToolBlock({
  block,
  hasFollowingText,
  index,
  threadId,
  onOpenArtifact,
}: Readonly<InlineToolBlockProps>) {
  const { toolCards } = useTimelinePresentation();
  const steps = block.kind === 'rich-tool' ? block.steps : [block.step];
  const latestStep = steps[steps.length - 1];
  // A still-streaming mutation step has no parseable artifact_id yet, which
  // would disable the card's open action; fall back to the newest step whose
  // target is resolved so the merged card stays openable while args stream.
  const cardStep =
    [...steps]
      .reverse()
      .find((step) => getArtifactToolTarget(toolCards, step.toolUse)) ??
    latestStep;
  const card =
    block.kind === 'rich-tool'
      ? renderRichToolCard(toolCards, {
          toolUse: cardStep.toolUse,
          result: cardStep.result,
          decision: cardStep.decision,
          isStreaming: latestStep.status === 'in_progress',
          threadId,
          onOpenArtifact,
          index,
        })
      : null;
  const confirmation = useToolCallConfirmation();
  const rowSteps = steps.filter((step) =>
    hasRunOrIsRunning(step, confirmation),
  );
  return (
    <div className="flex flex-col gap-2">
      {rowSteps.length > 1 ? (
        <ActivityBlock steps={rowSteps} hasFollowingText={hasFollowingText} />
      ) : (
        rowSteps.map((step) => (
          <AgentRunTimelineRow key={step.key} step={step} />
        ))
      )}
      {card}
    </div>
  );
}

// A call awaiting confirmation has not run, and a rejected one never does.
// While the decisions are sent, every call of the paused turn is in
// progress; only the confirmed ones run.
function hasRunOrIsRunning(
  step: ToolTimelineStep,
  { decisionFor }: ToolCallConfirmation,
): boolean {
  if (!step.toolUse.requiresConfirmation) return true;
  if (step.decision) return step.decision === 'confirmed';
  return (
    step.status === 'in_progress' &&
    decisionFor(step.toolUse.id)?.approved === true
  );
}
