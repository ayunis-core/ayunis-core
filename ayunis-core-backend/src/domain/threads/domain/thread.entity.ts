import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { Message } from 'src/domain/messages/domain/message.entity';
import type { MessageContent } from 'src/domain/messages/domain/message-content.entity';
import { ToolUseMessageContent } from 'src/domain/messages/domain/message-contents/tool-use.message-content.entity';
import { AssistantMessage } from 'src/domain/messages/domain/messages/assistant-message.entity';
import { ToolResultMessage } from 'src/domain/messages/domain/messages/tool-result-message.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import type { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import type { SourceAssignment } from './thread-source-assignment.entity';
import type { KnowledgeBaseAssignment } from './thread-knowledge-base-assignment.entity';
import type { KnowledgeBaseSummary } from 'src/domain/knowledge-bases/domain/knowledge-base-summary';
import { CHAT_ORIGIN, type ThreadOrigin } from './thread-origin';
import type { SessionClient } from 'src/common/context/session-client';
import type { ThreadCompaction } from './thread-compaction.entity';
import { ThreadsConstants } from './threads.constants';
import {
  SourceAlreadyAssignedError,
  ThreadSourceLimitExceededError,
} from './threads.errors';

export class Thread {
  id: UUID;
  userId: UUID;
  model?: PermittedLanguageModel;
  /** Mode the chat was started with; null when an individual model was picked. */
  mode: ModelMode | null;
  sourceAssignments?: SourceAssignment[];
  mcpIntegrationIds: UUID[];
  knowledgeBaseAssignments?: KnowledgeBaseAssignment[];
  title?: string;
  messages: Message[];
  isAnonymous: boolean;
  workspaceId: UUID | null;
  origin: ThreadOrigin;
  /** The token client (e.g. the Outlook pane) the chat was started from; null for the web app. */
  client: SessionClient | null;
  /**
   * The provider-measured context size of the last root-run model call, or
   * `ThreadsConstants.CONTEXT_NOT_MEASURED`.
   */
  contextTokens: number;
  /** The newest compaction; only `FindThreadUseCase` loads it. */
  compaction: ThreadCompaction | null;
  /** Ids of the run capabilities the chat loaded on demand; they stay loaded. */
  loadedCapabilityIds: string[];
  /**
   * The remote environment the user allowed this chat to use; at most one,
   * null when none was attached or it was deleted.
   */
  environmentId: UUID | null;
  lastActivityAt: Date;
  createdAt: Date;
  updatedAt: Date;

  constructor(params: {
    id?: UUID;
    userId: UUID;
    model?: PermittedLanguageModel;
    mode?: ModelMode | null;
    sourceAssignments?: SourceAssignment[];
    mcpIntegrationIds?: UUID[];
    knowledgeBaseAssignments?: KnowledgeBaseAssignment[];
    title?: string;
    messages: Message[];
    isAnonymous?: boolean;
    workspaceId?: UUID | null;
    origin?: ThreadOrigin;
    client?: SessionClient | null;
    contextTokens?: number;
    compaction?: ThreadCompaction | null;
    loadedCapabilityIds?: string[];
    environmentId?: UUID | null;
    lastActivityAt?: Date;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.userId = params.userId;
    this.model = params.model;
    this.mode = params.mode ?? null;
    this.sourceAssignments = params.sourceAssignments;
    this.mcpIntegrationIds = params.mcpIntegrationIds ?? [];
    this.knowledgeBaseAssignments = params.knowledgeBaseAssignments;
    this.title = params.title;
    this.messages = params.messages;
    this.isAnonymous = params.isAnonymous ?? false;
    this.workspaceId = params.workspaceId ?? null;
    this.origin = params.origin ?? CHAT_ORIGIN;
    this.client = params.client ?? null;
    this.contextTokens =
      params.contextTokens ?? ThreadsConstants.CONTEXT_NOT_MEASURED;
    this.compaction = params.compaction ?? null;
    this.loadedCapabilityIds = params.loadedCapabilityIds ?? [];
    this.environmentId = params.environmentId ?? null;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
    // A freshly created thread's last activity is its creation time; it is
    // bumped whenever a message is added (see RecordThreadActivityUseCase).
    this.lastActivityAt = params.lastActivityAt ?? this.createdAt;
  }

  getLastMessage(): Message | undefined {
    return this.messages.at(-1);
  }

  addMessage(message: Message): void {
    this.messages.push(message);
  }

  /**
   * The messages after the last user message. Results a stopped run stored
   * late for calls from before that message belong to the earlier answer.
   */
  lastAnswer(): Message[] {
    const lastPrompt = this.messages.findLastIndex(
      (message) => message instanceof UserMessage,
    );
    if (lastPrompt === -1) return [];
    const earlierCalls = new Set(
      this.messages
        .slice(0, lastPrompt)
        .flatMap(({ content }) => toolCallsIn(content).map(({ id }) => id)),
    );
    return this.messages
      .slice(lastPrompt + 1)
      .filter(
        (message) =>
          !(message instanceof ToolResultMessage) ||
          !message.content.every(({ toolId }) => earlierCalls.has(toolId)),
      );
  }

  /** The measured context size still counts the answer, so it is cleared. */
  removeLastAnswer(): void {
    const answer = new Set(this.lastAnswer().map(({ id }) => id));
    this.messages = this.messages.filter(({ id }) => !answer.has(id));
    this.contextTokens = ThreadsConstants.CONTEXT_NOT_MEASURED;
  }

  /**
   * The calls of the latest assistant turn that no result answers yet. A run
   * that ends on a call awaiting a client result still stores the results of
   * that call's siblings, so the open call can sit behind a tool-result
   * message.
   */
  openToolCalls(): ToolUseMessageContent[] {
    const turn = this.messages.findLastIndex(
      (message) => !(message instanceof ToolResultMessage),
    );
    if (turn === -1) return [];
    const answered = new Set(
      this.messages
        .slice(turn + 1)
        .filter((message) => message instanceof ToolResultMessage)
        .flatMap(({ content }) => content.map(({ toolId }) => toolId)),
    );
    return toolCallsIn(this.messages[turn].content).filter(
      ({ id }) => !answered.has(id),
    );
  }

  /** Everything after the last assistant message without tool calls. */
  unfinishedTurn(): Message[] {
    const lastFinished = this.messages.findLastIndex(
      (message) =>
        message instanceof AssistantMessage &&
        toolCallsIn(message.content).length === 0,
    );
    return this.messages.slice(lastFinished + 1);
  }

  withCompaction(compaction: ThreadCompaction | null): Thread {
    return new Thread({ ...this, compaction });
  }

  assertCanAddSources(count = 1): void {
    const assigned = this.sourceAssignments?.length ?? 0;
    if (assigned + count > ThreadsConstants.MAX_SOURCES) {
      throw new ThreadSourceLimitExceededError(ThreadsConstants.MAX_SOURCES);
    }
  }

  assertSourceNotAssigned(sourceId: UUID): void {
    if (this.sourceAssignments?.some(({ source }) => source.id === sourceId)) {
      throw new SourceAlreadyAssignedError(sourceId);
    }
  }

  /**
   * The same knowledge base can be assigned once by the user (no origin
   * skill) and once by each skill.
   */
  hasKnowledgeBaseAssignment(
    knowledgeBaseId: UUID,
    originSkillId: UUID | undefined,
  ): boolean {
    return (this.knowledgeBaseAssignments ?? []).some(
      (assignment) =>
        assignment.knowledgeBase.id === knowledgeBaseId &&
        assignment.originSkillId === originSkillId,
    );
  }

  /**
   * Returns deduplicated knowledge bases by knowledgeBaseId.
   * The same KB can appear multiple times in knowledgeBaseAssignments
   * when it was assigned by different origin skills.
   */
  getUniqueKnowledgeBases(): KnowledgeBaseSummary[] {
    const seen = new Set<UUID>();
    const result: KnowledgeBaseSummary[] = [];
    for (const assignment of this.knowledgeBaseAssignments ?? []) {
      if (!seen.has(assignment.knowledgeBase.id)) {
        seen.add(assignment.knowledgeBase.id);
        result.push(assignment.knowledgeBase);
      }
    }
    return result;
  }
}

function toolCallsIn(
  contents: readonly MessageContent[],
): ToolUseMessageContent[] {
  return contents.filter((content) => content instanceof ToolUseMessageContent);
}
