import type {
  GetThreadResponseDto,
  ToolCallDecisionDto,
} from '@ayunis/api-client/schemas';
import {
  createContext,
  memo,
  useContext,
  useMemo,
  useState,
  type RefObject,
} from 'react';
import {
  Markdown,
  PiiMaskProvider,
  SourceCitationProvider,
  usePiiMasks,
  type SourceCitation,
} from '#/shared/ui/markdown/index.ts';
import {
  AssistantMessageFrame,
  ChatMessageList,
  CompactionStatus,
  CopyMessageButton,
  copyableMessageContent,
  EditMessageButton,
  RegenerateAnswerButton,
  UserMessage,
  ConversationMessageImage,
  ResponseStartOrb,
  RoutineNudgeNotice,
  ReadAloudAction,
} from '#/widgets/message-list/index.ts';
import { resolvedPromptText } from '#/screens/conversation/lib/sent-prompts.ts';
import { useEditMessage } from '#/screens/conversation/api/use-edit-message.ts';
import {
  AgentRunTimeline,
  sourceProcessingRun,
  ToolCallConfirmationContext,
  useRenderUnits,
  useToolCallDecisions,
  type AgentRunUnit,
  type SourceProcessingTimelineStep,
  type TimelinePresentation,
} from '#/widgets/timeline/index.ts';
import type { ChatViewConfig } from '#/shared/config/chat-config.ts';
import type { ClientToolRegistration } from '#/shared/model/client-tools.ts';
import type { ToolCardRegistration } from '#/shared/model/tool-cards.ts';
import type { ToolCards } from '#/shared/model/tool-card-types.ts';
import { SourceCitationDialog } from '#/features/citations/index.ts';
import { ContextHint } from './conversation-context-hint';
import { usePiiUnmask } from '#/features/pii-reveal/index.ts';
import { ASK_USER_TOOL_NAME, AskUserCard } from '#/features/ask-user/index.ts';
import {
  ToolCallResultContext,
  type ToolCallRef,
} from '#/shared/model/tool-call-result.ts';

type Message = GetThreadResponseDto['messages'][number];

const CompactingContext = createContext(false);
const SourceImportContext = createContext<
  SourceProcessingTimelineStep[] | undefined
>(undefined);

function ResponsePendingIndicator() {
  const isCompacting = useContext(CompactingContext);
  const sourceImport = useContext(SourceImportContext);
  if (isCompacting) return <CompactionStatus />;
  // Without the conversation's presentation, so it never nests this indicator.
  if (sourceImport) {
    return <AgentRunTimeline unit={sourceProcessingRun(sourceImport)} />;
  }
  return <ResponseStartOrb />;
}

// One element for every render: the timeline presentation is memoized on it.
const RESPONSE_PENDING = <ResponsePendingIndicator />;

interface ContentProps {
  readonly config: ChatViewConfig;
  readonly threadId: string;
  readonly messages: Message[];
  readonly masks: GetThreadResponseDto['piiMasks'];
  readonly isStreaming: boolean;
  readonly isCompacting: boolean;
  /** The files the run waits for before its next model call. */
  readonly sourceImport?: SourceProcessingTimelineStep[];
  readonly canDecide: boolean;
  readonly decide: (decisions: ToolCallDecisionDto[]) => Promise<void>;
  /** Posts a tool card's result, resuming the run that ended on its call. */
  readonly submitToolResult: (
    call: ToolCallRef,
    result: string,
  ) => Promise<void>;
  readonly timeline: TimelinePresentation;
  readonly pendingSubmission: string | null;
  /** The files a waiting message is held for, as a running activity. */
  readonly processing?: AgentRunUnit;
  /** False while files are processing: their activity shows instead of the orb. */
  readonly showOrb: boolean;
  /** False while a run would overwrite what the chat shows. */
  readonly canEdit: boolean;
  /** False while an answer runs or files are processing. */
  readonly canRegenerate: boolean;
  /** Replaces the last answer; keeps its identity across renders. */
  readonly regenerate: () => void;
}

export function useConversationTimeline<Context, Outcome>(
  registeredCards: ToolCards | undefined,
  onCodeCopied: (() => void) | undefined,
  registry?: ReadonlyMap<string, ClientToolRegistration<Context, Outcome>>,
): TimelinePresentation {
  return useMemo(() => {
    const toolCards = new Map<string, ToolCardRegistration>([
      [
        ASK_USER_TOOL_NAME,
        {
          render: AskUserCard,
          action: { labelKey: 'chat.timeline.actions.ask_user' },
        },
      ],
      ...(registeredCards ?? []),
    ]);
    for (const [name, { render }] of registry ?? []) {
      if (render && !toolCards.has(name)) toolCards.set(name, { render });
    }
    return { toolCards, pendingIndicator: RESPONSE_PENDING, onCodeCopied };
  }, [registeredCards, onCodeCopied, registry]);
}

function useToolResultSubmission(
  canSubmit: boolean,
  submitToolResult: ContentProps['submitToolResult'],
) {
  return useMemo(
    () => ({
      canSubmit,
      submit: (call: ToolCallRef, result: string) =>
        void submitToolResult(call, result),
    }),
    [canSubmit, submitToolResult],
  );
}

export function ChatConversationContent(props: ContentProps) {
  const { timeline, isStreaming, canDecide, decide, threadId } = props;
  const units = useRenderUnits(props.messages, {
    isStreaming,
    hasPendingUserTurn: props.pendingSubmission !== null,
    toolCards: timeline.toolCards,
  });
  const showLoading =
    props.pendingSubmission !== null ||
    (isStreaming && units.at(-1)?.kind === 'user');
  const confirmation = useToolCallDecisions({
    messages: props.messages,
    isStreaming: !canDecide,
    sendDecisions: decide,
  });
  const toolResults = useToolResultSubmission(
    canDecide,
    props.submitToolResult,
  );
  const pii = usePiiUnmask(threadId);
  const [citation, setCitation] = useState<SourceCitation | null>(null);
  return (
    <PiiMaskProvider masks={props.masks} onUnmaskRequest={pii.onUnmaskRequest}>
      <SourceCitationProvider onCitationClick={setCitation}>
        <ToolCallConfirmationContext.Provider value={confirmation}>
          <ToolCallResultContext.Provider value={toolResults}>
            <CompactingContext.Provider value={props.isCompacting}>
              <SourceImportContext.Provider value={props.sourceImport}>
                <ConversationMessages
                  content={props}
                  units={units}
                  showLoading={showLoading}
                />
              </SourceImportContext.Provider>
            </CompactingContext.Provider>
          </ToolCallResultContext.Provider>
        </ToolCallConfirmationContext.Provider>
      </SourceCitationProvider>
      {citation && (
        <SourceCitationDialog
          threadId={threadId}
          selectedCitation={citation}
          events={props.config.events}
          onClose={() => setCitation(null)}
        />
      )}
      {pii.dialog}
    </PiiMaskProvider>
  );
}

function WaitingRunTimeline({
  unit,
  content,
}: Readonly<{ unit: AgentRunUnit; content: ContentProps }>) {
  return (
    <AgentRunTimeline
      unit={unit}
      threadId={content.threadId}
      onOpenArtifact={content.config.events.onOpenArtifact}
      presentation={content.timeline}
    />
  );
}

function ConversationMessages({
  content,
  units,
  showLoading,
}: Readonly<{
  content: ContentProps;
  units: ReturnType<typeof useRenderUnits>;
  showLoading: boolean;
}>) {
  const { config } = content;
  const editMessage = useEditMessage(content.threadId);
  const waiting = content.pendingSubmission !== null && content.processing;
  const lastAnswer = lastAnswerUnit(units, content.pendingSubmission);
  return (
    <ChatMessageList<AgentRunUnit>
      units={units}
      pendingSubmission={content.pendingSubmission}
      contextHint={
        config.contextHint && <ContextHint hint={config.contextHint} />
      }
      renderUser={(message) => (
        <ConversationUserMessage
          message={message}
          onCopied={config.events.onMessageCopied}
          canEdit={content.canEdit}
          onEdit={editMessage}
        />
      )}
      renderRun={(unit, grouped) => (
        <ConversationAssistantRun
          unit={unit}
          grouped={grouped}
          threadId={content.threadId}
          onOpenArtifact={config.events.onOpenArtifact}
          timeline={content.timeline}
          onMessageCopied={config.events.onMessageCopied}
          {...regenerateProps(unit === lastAnswer, content)}
        />
      )}
      waiting={
        waiting && <WaitingRunTimeline unit={waiting} content={content} />
      }
      loading={
        showLoading && !waiting && content.showOrb ? (
          <div className="mt-4">{RESPONSE_PENDING}</div>
        ) : undefined
      }
    />
  );
}

/** The answer that may be regenerated: it follows a prompt and ends the chat. */
function lastAnswerUnit(
  units: ReturnType<typeof useRenderUnits>,
  pendingSubmission: string | null,
): AgentRunUnit | undefined {
  const last = units.at(-1);
  if (pendingSubmission !== null || last?.kind !== 'agent-run') return;
  return units.some((unit) => unit.kind === 'user') ? last : undefined;
}

/** Only the last answer gets them, so the other answers keep their props. */
function regenerateProps(isLastAnswer: boolean, content: ContentProps) {
  return {
    onRegenerate: isLastAnswer ? content.regenerate : undefined,
    regenerateDisabled: isLastAnswer && !content.canRegenerate,
  };
}

const ConversationAssistantRun = memo(function ConversationAssistantRun({
  unit,
  grouped,
  threadId,
  onOpenArtifact,
  timeline,
  onMessageCopied,
  onRegenerate,
  regenerateDisabled,
}: Readonly<{
  unit: AgentRunUnit;
  grouped: boolean;
  threadId: string;
  onOpenArtifact: ChatViewConfig['events']['onOpenArtifact'];
  timeline: ContentProps['timeline'];
  onMessageCopied: ChatViewConfig['events']['onMessageCopied'];
  onRegenerate?: () => void;
  regenerateDisabled: boolean;
}>) {
  const hasText = unit.blocks.some((block) => block.kind === 'text');
  return (
    <AssistantMessageFrame
      grouped={grouped}
      actions={
        hasText || onRegenerate
          ? (ref) => (
              <AssistantRunActions
                unit={unit}
                contentRef={ref}
                hasText={hasText}
                onCopied={() => onMessageCopied?.('assistant')}
                onRegenerate={onRegenerate}
                regenerateDisabled={regenerateDisabled}
              />
            )
          : undefined
      }
    >
      <AgentRunTimeline
        unit={unit}
        threadId={threadId}
        onOpenArtifact={onOpenArtifact}
        presentation={timeline}
      />
    </AssistantMessageFrame>
  );
});

const ConversationUserMessage = memo(function ConversationUserMessage({
  message,
  onCopied,
  canEdit,
  onEdit,
}: Readonly<{
  message: Message;
  onCopied: ChatViewConfig['events']['onMessageCopied'];
  canEdit: boolean;
  onEdit: ReturnType<typeof useEditMessage>;
}>) {
  const masks = usePiiMasks();
  return (
    <UserMessage
      message={message}
      renderText={(text) => <Markdown className="[&_p]:!my-0">{text}</Markdown>}
      renderNudge={(text) => <RoutineNudgeNotice text={text} />}
      renderImage={(image) => (
        <ConversationMessageImage
          key={`${message.id}-${image.index}`}
          threadId={message.threadId}
          messageId={message.id}
          index={image.index}
          altText={image.altText}
        />
      )}
      actions={
        <div className="flex items-center gap-0.5">
          <CopyMessageButton
            getContent={() => ({
              text: resolvedPromptText(message, masks),
            })}
            onCopied={() => onCopied?.('user')}
          />
          {message.role === 'user' && (
            <EditMessageButton
              getText={() => resolvedPromptText(message, masks)}
              disabled={!canEdit}
              onSave={(text) => onEdit(message.id, text)}
            />
          )}
        </div>
      }
    />
  );
});

function AssistantRunActions({
  unit,
  contentRef,
  hasText,
  onCopied,
  onRegenerate,
  regenerateDisabled,
}: Readonly<{
  unit: AgentRunUnit;
  contentRef: RefObject<HTMLDivElement | null>;
  hasText: boolean;
  onCopied: () => void;
  onRegenerate?: () => void;
  regenerateDisabled: boolean;
}>) {
  return (
    <>
      {hasText && (
        <>
          <CopyAssistantMessage contentRef={contentRef} onCopied={onCopied} />
          <ReadAloudAction unit={unit} contentRef={contentRef} />
        </>
      )}
      {onRegenerate && (
        <RegenerateAnswerButton
          disabled={regenerateDisabled}
          onRegenerate={onRegenerate}
        />
      )}
    </>
  );
}

function CopyAssistantMessage({
  contentRef,
  onCopied,
}: Readonly<{
  contentRef: RefObject<HTMLDivElement | null>;
  onCopied?: () => void;
}>) {
  function getContent() {
    const nodes = contentRef.current?.querySelectorAll(
      '[data-copyable="true"]',
    );
    if (!nodes?.length) return null;
    const parts = Array.from(nodes, copyableMessageContent);
    return {
      html: parts.map(({ html }) => html).join('<br><br>'),
      text: parts.map(({ text }) => text).join('\n\n'),
    };
  }

  return <CopyMessageButton getContent={getContent} onCopied={onCopied} />;
}
