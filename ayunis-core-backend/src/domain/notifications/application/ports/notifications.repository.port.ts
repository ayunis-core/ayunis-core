import type { UUID } from 'crypto';
import type { Paginated } from 'src/common/pagination/paginated.entity';
import type { PaginatedQueryParams } from 'src/common/pagination/paginated.query';
import type { UnreadNotificationTypeCount } from 'src/domain/notifications/application/models/unread-notification-counts.model';
import type {
  Notification,
  RoutineNotification,
} from 'src/domain/notifications/domain/notification.entity';
import type { NotificationType } from 'src/domain/notifications/domain/notification-type.enum';

export interface NotificationsFilter {
  routineId?: UUID;
  type?: NotificationType;
  unread?: boolean;
}

export interface NotificationsOrder {
  /** Unread before read; within each, still newest first. */
  unreadFirst?: boolean;
}

export abstract class NotificationsRepository {
  /**
   * One insert per subject, however many recipients: a fan-out to many users
   * is a single statement.
   */
  abstract createMany(notifications: Notification[]): Promise<void>;
  /**
   * Creates the notifications unless their routine thread would then have
   * more than `limit`, in which case nothing is written and false is
   * returned. Concurrent calls for the same thread are serialized, so the
   * limit holds.
   */
  abstract createWithinRoutineThreadLimit(
    notifications: RoutineNotification[],
    routineThreadId: UUID,
    limit: number,
  ): Promise<boolean>;
  abstract findById(userId: UUID, id: UUID): Promise<Notification | null>;
  /** Newest first. */
  abstract findPageByUserId(
    userId: UUID,
    page: PaginatedQueryParams,
    filter?: NotificationsFilter,
    order?: NotificationsOrder,
  ): Promise<Paginated<Notification>>;
  /** Only the types with unread notifications, ordered by type. */
  abstract countUnreadByType(
    userId: UUID,
  ): Promise<UnreadNotificationTypeCount[]>;
  /** Keeps the first read time of a notification read before. */
  abstract markRead(
    userId: UUID,
    id: UUID,
    readAt: Date,
  ): Promise<Notification | null>;
  abstract markUnread(userId: UUID, id: UUID): Promise<Notification | null>;
  /** Returns how many notifications were unread. */
  abstract markAllRead(userId: UUID, readAt: Date): Promise<number>;
  abstract countByOrgCreatedBefore(orgId: UUID, before: Date): Promise<number>;
  abstract deleteByOrgCreatedBefore(orgId: UUID, before: Date): Promise<number>;
  /** Returns how many were deleted. */
  abstract deleteByUserIdAndWorkspaceId(
    userId: UUID,
    workspaceId: UUID,
  ): Promise<number>;
  /**
   * Deletes a user's notifications about the team and about the skills and
   * knowledge bases the team owns now. Returns how many were deleted.
   */
  abstract deleteByUserIdAboutTeam(userId: UUID, teamId: UUID): Promise<number>;
  /** Returns how many were deleted. */
  abstract deleteBySkillIdAndUserIds(
    skillId: UUID,
    userIds: UUID[],
  ): Promise<number>;
  /** Returns how many were deleted. */
  abstract deleteByKnowledgeBaseIdAndUserIds(
    knowledgeBaseId: UUID,
    userIds: UUID[],
  ): Promise<number>;
}
