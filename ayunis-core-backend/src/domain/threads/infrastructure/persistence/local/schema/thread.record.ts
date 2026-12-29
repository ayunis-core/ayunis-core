import { UUID } from 'crypto';
import { MessageRecord } from 'src/domain/messages/infrastructure/persistence/local/schema/message.record';
import {
  Check,
  Column,
  Entity,
  OneToMany,
  Index,
  ManyToOne,
  ManyToMany,
  JoinColumn,
  JoinTable,
} from 'typeorm';
import { BaseRecord } from 'src/common/db/base-record';
import { PermittedModelRecord } from 'src/domain/models/infrastructure/persistence/local-permitted-models/schema/permitted-model.record';
import { ThreadSourceAssignmentRecord } from './thread-source-assignment.record';
import { ThreadKnowledgeBaseAssignmentRecord } from './thread-knowledge-base-assignment.record';
import { McpIntegrationRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/mcp-integration.record';
import { UserRecord } from 'src/iam/users/infrastructure/persistence/local/schema/user.record';
import { WorkspaceRecord } from 'src/domain/workspaces/infrastructure/persistence/local/schema/workspace.record';
import { ReleaseNoteRecord } from 'src/domain/release-notes/infrastructure/persistence/local/schema/release-note.record';
import { RoutineRecord } from 'src/domain/routines/infrastructure/persistence/local/schema/routine.record';
import { RecordingRecord } from 'src/domain/recordings/infrastructure/persistence/local/schema/recording.record';
import { NotificationRecord } from 'src/domain/notifications/infrastructure/persistence/local/schema/notification.record';
import { ThreadOriginKind } from 'src/domain/threads/domain/thread-origin';
import { OnboardingStage } from 'src/iam/onboarding/domain/value-objects/onboarding-stage.enum';
import { GuideFeature } from 'src/domain/threads/domain/guide-feature.enum';

import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import type { SessionClient } from 'src/common/context/session-client';
import { EnvironmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment.record';

@Entity({ name: 'threads' })
@Check(`"routineId" IS NULL OR "origin" = 'routine'`)
@Check(`"sourceNotificationId" IS NULL OR "origin" = 'notification'`)
@Check(`"sourceReleaseNoteId" IS NULL OR "origin" = 'release_note'`)
@Check(`"sourceRecordingId" IS NULL OR "origin" = 'recording'`)
@Check(`("onboardingStage" IS NOT NULL) = ("origin" = 'onboarding')`)
@Check(`("guideFeature" IS NOT NULL) = ("origin" = 'feature_guide')`)
export class ThreadRecord extends BaseRecord {
  @Column()
  @Index()
  userId: UUID;

  @ManyToOne(() => UserRecord, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user: UserRecord;

  @Column({ nullable: true })
  @Index()
  modelId?: UUID;

  @ManyToOne(() => PermittedModelRecord, { onDelete: 'SET NULL' })
  model?: PermittedModelRecord;

  @Column({ type: 'enum', enum: ModelMode, nullable: true })
  mode: ModelMode | null;

  @Column({ nullable: true })
  title?: string;

  @Column({ default: false })
  isAnonymous: boolean;

  /**
   * The workspace ("Projekt") this chat is filed under, if any. Deleting the
   * workspace deletes its chats — the rows go by this cascade, their MinIO
   * blobs by the WorkspaceDeletionRequestedEvent listener.
   */
  @Column({ type: 'varchar', nullable: true })
  @Index()
  workspaceId: UUID | null;

  @ManyToOne(() => WorkspaceRecord, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspaceId' })
  workspace?: WorkspaceRecord;

  /**
   * The kind of the thread's origin. Its details live in the columns below,
   * each only set for its own kind.
   */
  @Column({
    type: 'enum',
    enum: ThreadOriginKind,
    default: ThreadOriginKind.CHAT,
  })
  origin: ThreadOriginKind;

  /**
   * The routine that created this routine thread. Deleting the routine keeps
   * its threads as conversation history; only the link goes.
   */
  @Column({ type: 'varchar', nullable: true })
  @Index()
  routineId: UUID | null;

  @ManyToOne(() => RoutineRecord, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'routineId' })
  routine?: RoutineRecord;

  /**
   * The notification this notification chat was started about ("Chat about
   * this"). Deleting the notification keeps the chat; only the link goes.
   */
  @Column({ type: 'varchar', nullable: true })
  @Index()
  sourceNotificationId: UUID | null;

  @ManyToOne(() => NotificationRecord, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'sourceNotificationId' })
  sourceNotification?: NotificationRecord;

  /** The onboarding stage an onboarding chat walks the user through; set exactly on onboarding threads. */
  @Column({ type: 'enum', enum: OnboardingStage, nullable: true })
  onboardingStage: OnboardingStage | null;

  /** The feature a feature-guide chat explains; set exactly on feature-guide threads. */
  @Column({ type: 'enum', enum: GuideFeature, nullable: true })
  guideFeature: GuideFeature | null;

  /**
   * The release note this chat was started about. Deleting the release note
   * keeps the chat; only the link goes.
   */
  @Column({ type: 'varchar', nullable: true })
  @Index()
  sourceReleaseNoteId: UUID | null;

  @ManyToOne(() => ReleaseNoteRecord, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'sourceReleaseNoteId' })
  sourceReleaseNote?: ReleaseNoteRecord;

  /**
   * The recording this chat was started about. Deleting the recording keeps
   * the chat; only the link goes.
   */
  @Column({ type: 'varchar', nullable: true })
  @Index()
  sourceRecordingId: UUID | null;

  @ManyToOne(() => RecordingRecord, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'sourceRecordingId' })
  sourceRecording?: RecordingRecord;

  /**
   * The token client the chat was started from. A varchar, not an enum, so a
   * new entry in the session client registry needs no migration.
   */
  @Column({ type: 'varchar', nullable: true })
  client: SessionClient | null;

  /** Run capability ids, never renamed; the runs module ignores unknown ones. */
  @Column({
    name: 'loaded_capability_ids',
    type: 'text',
    array: true,
    default: () => "'{}'",
  })
  loadedCapabilityIds: string[];

  /**
   * The remote environment the user allowed this chat to use. Deleting the
   * environment keeps the chat; only the link goes. Indexed only where set,
   * which few chats are.
   */
  @Index({ where: '"environment_id" IS NOT NULL' })
  @Column({ name: 'environment_id', type: 'varchar', nullable: true })
  environmentId: UUID | null;

  @ManyToOne(() => EnvironmentRecord, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'environment_id' })
  environment?: EnvironmentRecord;

  /**
   * Timestamp of the most recent conversation activity (last message added).
   * Drives admin-defined data-retention deletion, which keys off inactivity
   * rather than creation date. Distinct from `updatedAt`, which is bumped by
   * any row write (rename, model change) and would let incidental edits
   * silently extend retention. Nullable for backfill safety; the mapper always
   * sets it and retention queries COALESCE to `createdAt` defensively.
   */
  @Column({ type: 'timestamp', nullable: true })
  @Index()
  lastActivityAt?: Date;

  /**
   * Size of the model's context at the last model call of a root run, as the
   * provider measured it; overwritten after every such call. A rollback can
   * leave it slightly high because it still counts the deleted messages; the
   * next run's first call corrects it.
   */
  @Column({ name: 'context_tokens', type: 'int', default: 0 })
  contextTokens: number;

  @OneToMany(() => MessageRecord, (message) => message.thread)
  messages?: MessageRecord[];

  @OneToMany(
    () => ThreadSourceAssignmentRecord,
    (assignment) => assignment.thread,
    {
      cascade: true,
    },
  )
  sourceAssignments?: ThreadSourceAssignmentRecord[];

  @ManyToMany(() => McpIntegrationRecord)
  @JoinTable({ name: 'thread_mcp_integrations' })
  mcpIntegrations?: McpIntegrationRecord[];

  @OneToMany(
    () => ThreadKnowledgeBaseAssignmentRecord,
    (assignment) => assignment.thread,
    {
      cascade: true,
    },
  )
  knowledgeBaseAssignments?: ThreadKnowledgeBaseAssignmentRecord[];
}
