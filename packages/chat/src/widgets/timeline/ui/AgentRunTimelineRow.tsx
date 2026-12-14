import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Globe,
  Search,
  FileSearch,
  Wrench,
  Check,
  Loader2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { cn } from '@ayunis/ui/lib/cn';
import { TraceCollapsible, TraceLine } from './Trace';
import { PiiText } from '#/shared/ui/markdown/index.ts';
import type {
  TimelineStep,
  ToolTimelineStep,
  StepStatus,
  SourceProcessingTimelineStep,
} from '#/widgets/timeline/model/types.ts';
import { getToolActionLabel } from '#/widgets/timeline/lib/get-tool-action-label.ts';

import { useTimelinePresentation } from '#/widgets/timeline/model/timeline-presentation.tsx';
import type { ToolCards } from '#/shared/model/tool-card-types.ts';

interface AgentRunTimelineRowProps {
  step: TimelineStep;
}

export default function AgentRunTimelineRow({
  step,
}: Readonly<AgentRunTimelineRowProps>) {
  const { t } = useTranslation('chat');
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const open =
    userOpen ?? (step.kind === 'thinking' && step.status === 'in_progress');
  const { toolCards } = useTimelinePresentation();
  const { label, hasDetails, details } = getStepView(step, t, toolCards);

  const header = <StepHeader step={step} label={label} />;
  const hint = step.kind === 'tool' && step.status === 'error' && (
    <p className="ml-6 mb-1 text-xs text-muted-foreground">
      {t('chat.timeline.invalidToolCallHint')}
    </p>
  );

  if (!hasDetails)
    return (
      <>
        {header}
        {hint}
      </>
    );

  return (
    <TraceCollapsible
      open={open}
      onOpenChange={setUserOpen}
      line={header}
      hint={hint}
    >
      {details}
    </TraceCollapsible>
  );
}

function StepHeader({
  step,
  label,
}: Readonly<{ step: TimelineStep; label: string }>) {
  const toolUse = step.kind === 'tool' ? step.toolUse : undefined;
  return (
    <TraceLine
      icon={<StepIcon step={step} />}
      label={label}
      status={step.status}
      data-testid={
        step.kind === 'source_processing'
          ? 'attachment-progress'
          : toolUse && 'agent-run-tool-step'
      }
      data-stage={step.kind === 'source_processing' ? step.stage : undefined}
      data-tool-name={toolUse?.name}
    />
  );
}

const actionIcons = new Map([
  ['internet_search', Search],
  ['website_content', Globe],
  ['source_query', FileSearch],
  ['knowledge_query', FileSearch],
  ['load_tools', Wrench],
]);

function StepIcon({ step }: Readonly<{ step: TimelineStep }>) {
  if (step.kind === 'skill_instruction') {
    return <Sparkles className="h-4 w-4 flex-shrink-0 text-muted-foreground" />;
  }
  const integration =
    step.kind === 'tool' ? step.toolUse.integration : undefined;
  return (
    <StatusIcon
      status={step.status}
      toolName={step.kind === 'tool' ? step.toolUse.name : undefined}
      logoUrl={integration?.logoUrl ?? undefined}
      logoAlt={integration?.name}
    />
  );
}

interface StatusIconProps {
  status: StepStatus;
  toolName?: string;
  logoUrl?: string;
  logoAlt?: string;
}

function StatusIcon({
  status,
  toolName,
  logoUrl,
  logoAlt,
}: Readonly<StatusIconProps>) {
  if (status === 'in_progress') {
    return (
      <Loader2 className="h-4 w-4 flex-shrink-0 motion-safe:animate-spin text-muted-foreground" />
    );
  }
  if (status === 'error') {
    return <AlertCircle className="h-4 w-4 flex-shrink-0 text-destructive" />;
  }
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={logoAlt ?? ''}
        className="h-4 w-4 flex-shrink-0 rounded-sm object-contain"
      />
    );
  }
  const Icon = actionIcons.get(toolName ?? '') ?? Check;
  return <Icon className="size-4" />;
}

interface StepView {
  label: string;
  hasDetails: boolean;
  details: React.ReactNode;
}

function getStepView(
  step: TimelineStep,
  t: ReturnType<typeof useTranslation>['t'],
  toolCards: ToolCards,
): StepView {
  if (step.kind === 'source_processing') return sourceProcessingView(step, t);

  if (step.kind === 'thinking') {
    return {
      label: t('chat.timeline.thoughtProcess'),
      hasDetails: step.transcript.length > 0,
      details: (
        <ThinkingTranscript
          transcript={step.transcript}
          streaming={step.status === 'in_progress'}
        />
      ),
    };
  }

  if (step.kind === 'skill_instruction') {
    return {
      label: t('chat.skillInstructions'),
      hasDetails: step.text.length > 0,
      details: (
        <div className="max-h-40 overflow-y-auto">
          <div className="text-xs text-muted-foreground whitespace-pre-wrap">
            {step.text}
          </div>
        </div>
      ),
    };
  }

  return toolStepView(step, t, toolCards);
}

function toolStepLabel(
  step: ToolTimelineStep,
  t: ReturnType<typeof useTranslation>['t'],
  toolCards: ToolCards,
): string {
  if (step.status === 'error') return t('chat.timeline.invalidToolCall');
  if (step.toolUse.name.length === 0)
    return t('chat.timeline.preparingToolCall');
  const action = getToolActionLabel(step.toolUse, t, toolCards);
  return action.target ? `${action.verb}: ${action.target}` : action.verb;
}

function toolStepView(
  step: ToolTimelineStep,
  t: ReturnType<typeof useTranslation>['t'],
  toolCards: ToolCards,
): StepView {
  const params = step.toolUse.params as Record<string, unknown> | undefined;
  const hasParams = params !== undefined && Object.keys(params).length > 0;
  const streamedArguments = step.toolUse.stream?.argumentsJson;
  const input =
    streamedArguments ||
    (hasParams ? JSON.stringify(params, null, 2) : undefined);
  const result = step.result || undefined;
  const hasDetails = input !== undefined || result !== undefined;
  return {
    label: toolStepLabel(step, t, toolCards),
    hasDetails,
    details: <ToolStepDetails input={input} result={result} />,
  };
}

function ToolStepDetails({
  input,
  result,
}: Readonly<{ input?: string; result?: string }>) {
  return (
    <>
      {input && (
        <div className="max-h-32 overflow-y-auto">
          <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono">
            {input}
          </pre>
        </div>
      )}
      {result && (
        <div className="text-xs text-muted-foreground whitespace-pre-wrap break-words">
          <PiiText>{result}</PiiText>
        </div>
      )}
    </>
  );
}

interface ThinkingTranscriptProps {
  transcript: string;
  streaming: boolean;
}

function ThinkingTranscript({
  transcript,
  streaming,
}: Readonly<ThinkingTranscriptProps>) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (streaming && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript, streaming]);

  return (
    <div
      ref={scrollRef}
      className={cn('max-h-40 overflow-y-auto', streaming && 'min-h-24')}
    >
      <div className="text-xs text-muted-foreground whitespace-pre-wrap">
        <PiiText>{transcript}</PiiText>
      </div>
    </div>
  );
}

function sourceProcessingView(
  step: SourceProcessingTimelineStep,
  t: ReturnType<typeof useTranslation>['t'],
): StepView {
  const stage =
    step.stage === 'extracting' && step.isAudio ? 'transcribing' : step.stage;
  let label = t(`attachments.timeline.${stage}`, { name: step.sourceName });
  if (step.completed !== undefined && step.unit) {
    const count = t(`attachments.${step.unit}`, { count: step.completed });
    label += ` · ${count}`;
  }
  return { label, hasDetails: false, details: null };
}
