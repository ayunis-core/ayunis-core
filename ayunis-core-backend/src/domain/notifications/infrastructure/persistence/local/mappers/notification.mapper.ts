import { Injectable } from '@nestjs/common';
import { assertNever } from 'src/common/util/assert-never';
import {
  type Notification,
  RoutineNotification,
  WorkspaceNotification,
} from 'src/domain/notifications/domain/notification.entity';
import type { NotificationMedia } from 'src/domain/notifications/domain/notification-media';
import {
  isNotificationVideo,
  NotificationMediaType,
} from 'src/domain/notifications/domain/notification-media';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import type { RoutineNotificationType } from 'src/domain/notifications/domain/notification.entity';
import {
  type NotificationRecord,
  RoutineNotificationRecord,
  WorkspaceNotificationRecord,
} from 'src/domain/notifications/infrastructure/persistence/local/schema/notification.record';

type NotificationRow = NotificationRecord &
  Partial<
    Pick<RoutineNotificationRecord, 'routineId' | 'routineThreadId'> &
      Pick<WorkspaceNotificationRecord, 'workspaceId'>
  >;

/**
 * Reads by `subject`, not by record class: `UPDATE … RETURNING *` hands back
 * plain rows.
 */
@Injectable()
export class NotificationMapper {
  toDomain(record: NotificationRow): Notification {
    const common = {
      id: record.id,
      userId: record.userId,
      orgId: record.orgId,
      headline: record.headline,
      subheadline: record.subheadline,
      body: record.body,
      media: mediaToDomain(record),
      readAt: record.readAt,
      createdAt: record.createdAt,
    };
    switch (record.subject) {
      case NotificationSubject.ROUTINE:
        return new RoutineNotification({
          ...common,
          type: record.type as RoutineNotificationType,
          routineId: record.routineId ?? null,
          routineThreadId: record.routineThreadId ?? null,
        });
      case NotificationSubject.WORKSPACE:
        if (!record.workspaceId) {
          throw new Error(
            `Workspace notification ${record.id} has no workspace`,
          );
        }
        return new WorkspaceNotification({
          ...common,
          workspaceId: record.workspaceId,
        });
      default:
        return assertNever(record.subject);
    }
  }

  toRecord(domain: Notification): NotificationRecord {
    const record = this.subjectRecord(domain);
    record.id = domain.id;
    record.userId = domain.userId;
    record.orgId = domain.orgId;
    record.subject = domain.subject;
    record.type = domain.type;
    record.headline = domain.headline;
    record.subheadline = domain.subheadline;
    record.body = domain.body;
    Object.assign(record, mediaToRecord(domain.media));
    record.readAt = domain.readAt;
    record.createdAt = domain.createdAt;
    return record;
  }

  private subjectRecord(domain: Notification): NotificationRecord {
    if (domain instanceof RoutineNotification) {
      const record = new RoutineNotificationRecord();
      record.routineId = domain.routineId;
      record.routineThreadId = domain.routineThreadId;
      return record;
    }
    if (domain instanceof WorkspaceNotification) {
      const record = new WorkspaceNotificationRecord();
      record.workspaceId = domain.workspaceId;
      return record;
    }
    throw new Error(`Unknown notification subject: ${domain.subject}`);
  }
}

function mediaToRecord(
  media: NotificationMedia | null,
): Pick<
  NotificationRecord,
  'mediaType' | 'mediaUrl' | 'mediaStorageKey' | 'mediaContentType'
> {
  return {
    mediaType: media?.type ?? null,
    mediaUrl: media && isNotificationVideo(media) ? media.url : null,
    mediaStorageKey:
      media?.type === NotificationMediaType.IMAGE ? media.storageKey : null,
    mediaContentType:
      media?.type === NotificationMediaType.IMAGE ? media.contentType : null,
  };
}

function mediaToDomain(record: NotificationRecord): NotificationMedia | null {
  if (
    record.mediaType &&
    record.mediaType !== NotificationMediaType.IMAGE &&
    record.mediaUrl
  ) {
    return { type: record.mediaType, url: record.mediaUrl };
  }
  if (
    record.mediaType === NotificationMediaType.IMAGE &&
    record.mediaStorageKey &&
    record.mediaContentType
  ) {
    return {
      type: NotificationMediaType.IMAGE,
      storageKey: record.mediaStorageKey,
      contentType: record.mediaContentType,
    };
  }
  return null;
}
