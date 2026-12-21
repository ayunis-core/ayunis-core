import { Injectable } from '@nestjs/common';
import { assertNever } from 'src/common/util/assert-never';
import {
  IntegrationNotification,
  KnowledgeBaseNotification,
  type Notification,
  RoutineNotification,
  SkillNotification,
  TeamNotification,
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
  IntegrationNotificationRecord,
  KnowledgeBaseNotificationRecord,
  type NotificationRecord,
  RoutineNotificationRecord,
  SkillNotificationRecord,
  TeamNotificationRecord,
  WorkspaceNotificationRecord,
} from 'src/domain/notifications/infrastructure/persistence/local/schema/notification.record';

type NotificationRow = NotificationRecord &
  Partial<
    Pick<RoutineNotificationRecord, 'routineId' | 'routineThreadId'> &
      Pick<WorkspaceNotificationRecord, 'workspaceId'> &
      Pick<SkillNotificationRecord, 'skillId'> &
      Pick<TeamNotificationRecord, 'teamId'> &
      Pick<IntegrationNotificationRecord, 'mcpIntegrationId'> &
      Pick<KnowledgeBaseNotificationRecord, 'knowledgeBaseId'>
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
        return new WorkspaceNotification({
          ...common,
          workspaceId: requiredLink(record, record.workspaceId),
        });
      case NotificationSubject.SKILL:
        return new SkillNotification({
          ...common,
          skillId: requiredLink(record, record.skillId),
        });
      case NotificationSubject.TEAM:
        return new TeamNotification({
          ...common,
          teamId: requiredLink(record, record.teamId),
        });
      case NotificationSubject.INTEGRATION:
        return new IntegrationNotification({
          ...common,
          mcpIntegrationId: requiredLink(record, record.mcpIntegrationId),
        });
      case NotificationSubject.KNOWLEDGE_BASE:
        return new KnowledgeBaseNotification({
          ...common,
          knowledgeBaseId: requiredLink(record, record.knowledgeBaseId),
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
      return Object.assign(new WorkspaceNotificationRecord(), {
        workspaceId: domain.workspaceId,
      });
    }
    if (domain instanceof SkillNotification) {
      return Object.assign(new SkillNotificationRecord(), {
        skillId: domain.skillId,
      });
    }
    if (domain instanceof TeamNotification) {
      return Object.assign(new TeamNotificationRecord(), {
        teamId: domain.teamId,
      });
    }
    if (domain instanceof IntegrationNotification) {
      return Object.assign(new IntegrationNotificationRecord(), {
        mcpIntegrationId: domain.mcpIntegrationId,
      });
    }
    if (domain instanceof KnowledgeBaseNotification) {
      return Object.assign(new KnowledgeBaseNotificationRecord(), {
        knowledgeBaseId: domain.knowledgeBaseId,
      });
    }
    throw new Error(`Unknown notification subject: ${domain.subject}`);
  }
}

function requiredLink<T>(record: NotificationRecord, link: T | undefined): T {
  if (!link) {
    throw new Error(
      `${record.subject} notification ${record.id} has no ${record.subject}`,
    );
  }
  return link;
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
