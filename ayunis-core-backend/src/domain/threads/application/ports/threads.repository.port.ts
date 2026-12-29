import type { UUID } from 'crypto';
import type { Paginated } from 'src/common/pagination/paginated.entity';
import type { PastMessageMatch } from 'src/domain/threads/application/models/past-message-match.model';
import type { ThreadCitationContext } from 'src/domain/threads/application/models/thread-citation-context.model';
import type {
  PastChatActivityRange,
  PastChatScope,
} from 'src/domain/threads/domain/past-chat-scope';
import type { SourceAssignment } from 'src/domain/threads/domain/thread-source-assignment.entity';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import type { SessionClient } from 'src/common/context/session-client';

export interface ThreadsFindAllOptions {
  withSources?: boolean;
  withMessages?: boolean;
  withModel?: boolean;
  withKnowledgeBases?: boolean;
}

export interface ThreadsFindAllFilters {
  search?: string;
  workspaceId?: UUID;
  /** Threads filed under any of these workspaces. */
  workspaceIds?: UUID[];
  /** Only routine threads when true, every other thread when false. */
  isRoutine?: boolean;
  routineId?: UUID;
  /** Threads of this client; without it, only threads of the web app. */
  client?: SessionClient;
}

export interface ThreadsPagination {
  limit: number;
  offset: number;
}

/** Minimal thread reference used by data-retention enforcement. */
export interface ExpiredThreadRef {
  id: UUID;
  userId: UUID;
}

export interface FindExpiredThreadRefsParams {
  orgId: UUID;
  /** Threads whose last activity is strictly before this are expired. */
  activeBefore: Date;
  limit: number;
  offset: number;
}

export interface StaleThreadSourceRef {
  sourceId: UUID;
  orgId: UUID;
}

export interface ThreadContextRefs {
  workspaceId: UUID | null;
  knowledgeBaseIds: UUID[];
}

export interface FindPastChatsParams {
  userId: UUID;
  scope: PastChatScope;
  activity: PastChatActivityRange;
  pagination: ThreadsPagination;
}

export interface FindPastChatParams {
  userId: UUID;
  scope: PastChatScope;
  threadId: UUID;
}

export interface GrepPastMessagesParams {
  userId: UUID;
  scope: PastChatScope;
  pattern: string;
  created: PastChatActivityRange;
  limit: number;
}

export interface AddLoadedCapabilityIdsParams {
  threadId: UUID;
  userId: UUID;
  capabilityIds: readonly string[];
}

export interface AttachEnvironmentParams {
  threadId: UUID;
  userId: UUID;
  environmentId: UUID;
}

/** `other_attached`: the chat already uses another environment. */
export type AttachEnvironmentResult =
  'attached' | 'other_attached' | 'not_found';

export interface AddMcpIntegrationsParams {
  threadId: UUID;
  userId: UUID;
  mcpIntegrationIds: readonly UUID[];
}

export interface UpdateMcpIntegrationsParams {
  threadId: UUID;
  userId: UUID;
  mcpIntegrationIds: UUID[];
}

export abstract class ThreadsRepository {
  abstract create(thread: Thread): Promise<Thread>;
  abstract findOne(id: UUID, userId: UUID): Promise<Thread | null>;
  abstract existsForUser(id: UUID, userId: UUID): Promise<boolean>;
  abstract existsByUserId(userId: UUID): Promise<boolean>;
  abstract findContextRefs(
    id: UUID,
    userId: UUID,
  ): Promise<ThreadContextRefs | null>;
  abstract findCitationContext(
    id: UUID,
    userId: UUID,
  ): Promise<ThreadCitationContext | null>;
  abstract findAllByIds(userId: UUID, ids: UUID[]): Promise<Thread[]>;
  /**
   * The user's own non-anonymous chats in the scope, with the same workspace
   * membership condition as every user-scoped read. Routine threads and the
   * current chat are left out. Most recent activity first.
   */
  abstract findPastChats(
    params: FindPastChatsParams,
  ): Promise<Paginated<Thread>>;
  /** One chat `findPastChats` could list, with its messages in order. */
  abstract findPastChat(params: FindPastChatParams): Promise<Thread | null>;
  /**
   * User and assistant messages of the chats `findPastChats` could list whose
   * searchable text (the same as the chat search's) matches `pattern` as a
   * case-insensitive PostgreSQL regular expression, created in `created`.
   * Newest first, one match per message. Throws
   * `InvalidPastMessagePatternError` and `PastMessageSearchTimeoutError`.
   */
  abstract grepPastMessages(
    params: GrepPastMessagesParams,
  ): Promise<PastMessageMatch[]>;
  abstract findAll(
    userId: UUID,
    options?: ThreadsFindAllOptions,
    filters?: ThreadsFindAllFilters,
    pagination?: ThreadsPagination,
  ): Promise<Paginated<Thread>>;
  abstract findAllByModel(
    modelId: UUID,
    options?: ThreadsFindAllOptions,
  ): Promise<Thread[]>;
  abstract update(thread: Thread): Promise<Thread>;
  /**
   * Scoped to the creator but not to workspace membership: replacing a
   * deleted model must also reach the chats of creators who are no longer
   * members of the chat's workspace.
   */
  abstract updateModel(params: {
    threadId: UUID;
    userId: UUID;
    permittedModelId: UUID;
  }): Promise<void>;
  abstract updateTitle(params: {
    threadId: UUID;
    userId: UUID;
    title: string;
  }): Promise<void>;
  /**
   * Bumps the thread's last-activity timestamp. Best-effort and scoped by
   * threadId only (no userId): it is driven by the message-added event, which
   * carries no per-call ownership guarantee. A no-op if the thread is gone.
   */
  abstract updateLastActivityAt(params: {
    threadId: UUID;
    lastActivityAt: Date;
  }): Promise<void>;
  /**
   * Overwrites the thread's measured context size. Scoped by threadId only:
   * the run that measured it already holds the thread. A no-op if the thread
   * is gone.
   */
  abstract updateContextTokens(params: {
    threadId: UUID;
    contextTokens: number;
  }): Promise<void>;
  /**
   * Appends the given ids the thread does not hold yet to its loaded
   * capability ids, each once, in request order. One statement, so concurrent
   * loads never drop each other's ids.
   * Throws `ThreadNotFoundError` when the user cannot reach the thread.
   */
  abstract addLoadedCapabilityIds(
    params: AddLoadedCapabilityIdsParams,
  ): Promise<void>;
  /**
   * Attaches the environment in one statement that succeeds only while the
   * thread has no environment or already this one, so concurrent requests
   * never leave a chat with two. `not_found` when the user cannot reach the
   * thread.
   */
  abstract attachEnvironment(
    params: AttachEnvironmentParams,
  ): Promise<AttachEnvironmentResult>;
  abstract addSourceAssignment(params: {
    threadId: UUID;
    userId: UUID;
    sourceAssignment: SourceAssignment;
  }): Promise<void>;
  /**
   * Attaches freshly created sources in one statement under a row lock on
   * the thread, so two completions racing for the last slots cannot push the
   * thread past `maxSources`. Must run inside the caller's transaction.
   */
  abstract attachSourcesWithinCapacity(params: {
    threadId: UUID;
    userId: UUID;
    sourceIds: UUID[];
    maxSources: number;
  }): Promise<void>;
  /**
   * Attaches the given integrations the thread does not hold yet. One
   * statement, so concurrent adds never drop each other's entries.
   * Throws `ThreadNotFoundError` when the user cannot reach the thread.
   */
  abstract addMcpIntegrations(params: AddMcpIntegrationsParams): Promise<void>;
  abstract updateMcpIntegrations(
    params: UpdateMcpIntegrationsParams,
  ): Promise<void>;
  abstract addKnowledgeBaseAssignment(params: {
    threadId: UUID;
    userId: UUID;
    knowledgeBaseId: UUID;
    originSkillId?: UUID;
  }): Promise<void>;
  abstract removeKnowledgeBaseAssignment(params: {
    threadId: UUID;
    userId: UUID;
    knowledgeBaseId: UUID;
    originSkillId?: UUID;
  }): Promise<void>;
  /**
   * `workspaceId: null` detaches the thread from its workspace.
   * Throws `ThreadNotFoundError` when the user owns no such thread. Filing a
   * chat is treated as an edit and bumps `updatedAt`.
   */
  abstract assignToWorkspace(params: {
    threadId: UUID;
    userId: UUID;
    workspaceId: UUID | null;
  }): Promise<void>;
  /**
   * Scoped to the creator but not to workspace membership: callers decide
   * access first, and retention must also delete the chats of creators who
   * are no longer members of the chat's workspace.
   */
  abstract delete(id: UUID, userId: UUID): Promise<void>;
  abstract findAllIdsByUserId(userId: UUID): Promise<UUID[]>;
  /** Sources uploaded into the threads directly, not brought in by a skill. */
  abstract findDirectSourceIdsByThreadIds(threadIds: UUID[]): Promise<UUID[]>;
  abstract findAllIdsByWorkspaceId(workspaceId: UUID): Promise<UUID[]>;
  /** Returns the subset of the given ids whose thread rows still exist. */
  abstract filterExistingIds(threadIds: UUID[]): Promise<UUID[]>;
  abstract findAllByOrgIdWithSources(orgId: UUID): Promise<Thread[]>;
  /**
   * Returns a page of expired thread references (id + owner) for an org,
   * oldest-activity first. Activity is `lastActivityAt`, falling back to
   * `createdAt` defensively. Used by data-retention enforcement.
   */
  abstract findExpiredThreadRefsByOrg(
    params: FindExpiredThreadRefsParams,
  ): Promise<ExpiredThreadRef[]>;
  abstract removeSourceAssignmentsByOriginSkill(params: {
    originSkillId: UUID;
    userIds: UUID[];
  }): Promise<void>;
  abstract removeKnowledgeBaseAssignmentsByOriginSkill(params: {
    originSkillId: UUID;
    userIds: UUID[] | null;
    knowledgeBaseId?: UUID;
  }): Promise<void>;
  abstract removeDirectKnowledgeBaseAssignments(params: {
    knowledgeBaseId: UUID;
    userIds: UUID[];
  }): Promise<void>;
  /**
   * Returns source and owning-org IDs where (a) at least one direct
   * (non-skill) thread
   * assignment exists and (b) every such direct assignment points to a
   * thread whose messages are all older than `olderThan`. Empty threads do
   * NOT count as stale — they keep the source alive. The caller is
   * responsible for filtering out sources still referenced by other domains
   * (skills, knowledge bases) before deletion.
   */
  abstract findSourcesWithOnlyStaleDirectAssignments(
    olderThan: Date,
  ): Promise<StaleThreadSourceRef[]>;
}
