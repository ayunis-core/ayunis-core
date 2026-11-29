import {
  Check,
  ChildEntity,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  TableInheritance,
} from 'typeorm';
import type { UUID } from 'crypto';
import { BaseRecord } from 'src/common/db/base-record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';
import { RoutineRecord } from 'src/domain/routines/infrastructure/persistence/local/schema/routine.record';
import { ThreadRecord } from 'src/domain/threads/infrastructure/persistence/local/schema/thread.record';
import { WorkspaceRecord } from 'src/domain/workspaces/infrastructure/persistence/local/schema/workspace.record';
import { NotificationMediaType } from 'src/domain/notifications/domain/notification-media';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import { NotificationType } from 'src/domain/notifications/domain/notification-type.enum';
import {
  NOTIFICATION_HEADLINE_MAX_LENGTH,
  NOTIFICATION_MEDIA_URL_MAX_LENGTH,
  NOTIFICATION_SUBHEADLINE_MAX_LENGTH,
} from 'src/domain/notifications/domain/notifications.constants';

@Entity({ name: 'notifications' })
@TableInheritance({ column: { type: 'varchar', name: 'subject' } })
@Index(['userId', 'createdAt'])
@Index(['orgId', 'createdAt'])
@Check(
  `("mediaType" IS NULL AND "mediaUrl" IS NULL AND "mediaStorageKey" IS NULL AND "mediaContentType" IS NULL) OR ("mediaType" IN ('loom', 'vimeo', 'supercut') AND "mediaUrl" IS NOT NULL AND "mediaStorageKey" IS NULL AND "mediaContentType" IS NULL) OR ("mediaType" = 'image' AND "mediaUrl" IS NULL AND "mediaStorageKey" IS NOT NULL AND "mediaContentType" IS NOT NULL)`,
)
@Check(`"subject" <> 'workspace' OR "workspaceId" IS NOT NULL`)
export abstract class NotificationRecord extends BaseRecord {
  /** Deleting the user deletes their notifications. */
  @Column()
  userId: UUID;

  @ManyToOne(() => UserRecord, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: UserRecord;

  @Column()
  orgId: UUID;

  @ManyToOne(() => OrgRecord, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orgId' })
  org: OrgRecord;

  /** Declared so raw `RETURNING *` rows and loaded records both carry it. */
  @Column({ type: 'varchar' })
  subject: NotificationSubject;

  @Column({ type: 'enum', enum: NotificationType })
  type: NotificationType;

  @Column({ type: 'varchar', length: NOTIFICATION_HEADLINE_MAX_LENGTH })
  headline: string;

  @Column({
    type: 'varchar',
    length: NOTIFICATION_SUBHEADLINE_MAX_LENGTH,
    nullable: true,
  })
  subheadline: string | null;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'enum', enum: NotificationMediaType, nullable: true })
  mediaType: NotificationMediaType | null;

  /** The embed URL of a video. */
  @Column({
    type: 'varchar',
    length: NOTIFICATION_MEDIA_URL_MAX_LENGTH,
    nullable: true,
  })
  mediaUrl: string | null;

  /** The storage object of an image. */
  @Column({ type: 'varchar', nullable: true })
  mediaStorageKey: string | null;

  @Column({ type: 'varchar', nullable: true })
  mediaContentType: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;
}

@ChildEntity(NotificationSubject.ROUTINE)
export class RoutineNotificationRecord extends NotificationRecord {
  /** Deleting the routine keeps the notification; only the link goes. */
  @Column({ type: 'varchar', nullable: true })
  @Index()
  routineId: UUID | null;

  @ManyToOne(() => RoutineRecord, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'routineId' })
  routine?: RoutineRecord;

  /** Deleting the thread keeps the notification; only the link goes. */
  @Column({ type: 'varchar', nullable: true })
  @Index()
  routineThreadId: UUID | null;

  @ManyToOne(() => ThreadRecord, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'routineThreadId' })
  routineThread?: ThreadRecord;
}

@ChildEntity(NotificationSubject.WORKSPACE)
export class WorkspaceNotificationRecord extends NotificationRecord {
  /**
   * Nullable only because the table holds every subject; the check above
   * requires it here. Deleting the workspace deletes the notification.
   */
  @Column({ type: 'varchar', nullable: true })
  @Index()
  workspaceId: UUID;

  @ManyToOne(() => WorkspaceRecord, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspaceId' })
  workspace?: WorkspaceRecord;
}
