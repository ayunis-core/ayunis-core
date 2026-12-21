import { Injectable } from '@nestjs/common';
import type { Paginated } from 'src/common/pagination/paginated.entity';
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
import { isNotificationVideo } from 'src/domain/notifications/domain/notification-media';
import type {
  NotificationMediaResponseDto,
  NotificationResponseDto,
  PaginatedNotificationsResponseDto,
} from 'src/domain/notifications/presenters/http/dtos/notification-response.dto';

@Injectable()
export class NotificationDtoMapper {
  toDto(notification: Notification): NotificationResponseDto {
    return {
      id: notification.id,
      type: notification.type,
      headline: notification.headline,
      subheadline: notification.subheadline,
      body: notification.body,
      media: notification.media && this.toMediaDto(notification.media),
      ...this.toLinksDto(notification),
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    };
  }

  /** The API stays flat: links a notification's subject lacks are null. */
  private toLinksDto(
    notification: Notification,
  ): Pick<
    NotificationResponseDto,
    | 'routineId'
    | 'routineThreadId'
    | 'workspaceId'
    | 'skillId'
    | 'teamId'
    | 'mcpIntegrationId'
    | 'knowledgeBaseId'
  > {
    const routine = notification instanceof RoutineNotification;
    return {
      routineId: routine ? notification.routineId : null,
      routineThreadId: routine ? notification.routineThreadId : null,
      workspaceId:
        notification instanceof WorkspaceNotification
          ? notification.workspaceId
          : null,
      skillId:
        notification instanceof SkillNotification ? notification.skillId : null,
      teamId:
        notification instanceof TeamNotification ? notification.teamId : null,
      mcpIntegrationId:
        notification instanceof IntegrationNotification
          ? notification.mcpIntegrationId
          : null,
      knowledgeBaseId:
        notification instanceof KnowledgeBaseNotification
          ? notification.knowledgeBaseId
          : null,
    };
  }

  private toMediaDto(media: NotificationMedia): NotificationMediaResponseDto {
    return {
      type: media.type,
      url: isNotificationVideo(media) ? media.url : null,
    };
  }

  toPaginatedDto(
    page: Paginated<Notification>,
  ): PaginatedNotificationsResponseDto {
    return {
      data: page.data.map((notification) => this.toDto(notification)),
      pagination: {
        limit: page.limit,
        offset: page.offset,
        total: page.total,
      },
    };
  }
}
