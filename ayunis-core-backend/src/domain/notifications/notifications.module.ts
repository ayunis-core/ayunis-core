import { Module } from '@nestjs/common';
import { StorageModule } from 'src/domain/storage/storage.module';
import { NotificationsRepository } from 'src/domain/notifications/application/ports/notifications.repository.port';
import { CountUnreadNotificationsUseCase } from './application/use-cases/count-unread-notifications/count-unread-notifications.use-case';
import { DownloadNotificationImageUseCase } from './application/use-cases/download-notification-image/download-notification-image.use-case';
import { DeleteExpiredNotificationsUseCase } from './application/use-cases/delete-expired-notifications/delete-expired-notifications.use-case';
import { DeleteWorkspaceNotificationsUseCase } from './application/use-cases/delete-workspace-notifications/delete-workspace-notifications.use-case';
import { DeleteTeamNotificationsUseCase } from './application/use-cases/delete-team-notifications/delete-team-notifications.use-case';
import { DeleteSkillNotificationsUseCase } from './application/use-cases/delete-skill-notifications/delete-skill-notifications.use-case';
import { DeleteKnowledgeBaseNotificationsUseCase } from './application/use-cases/delete-knowledge-base-notifications/delete-knowledge-base-notifications.use-case';
import { FindMyNotificationsUseCase } from './application/use-cases/find-my-notifications/find-my-notifications.use-case';
import { FindNotificationUseCase } from './application/use-cases/find-notification/find-notification.use-case';
import { MarkAllNotificationsReadUseCase } from './application/use-cases/mark-all-notifications-read/mark-all-notifications-read.use-case';
import { MarkNotificationReadUseCase } from './application/use-cases/mark-notification-read/mark-notification-read.use-case';
import { MarkNotificationUnreadUseCase } from './application/use-cases/mark-notification-unread/mark-notification-unread.use-case';
import { NotifyUserUseCase } from './application/use-cases/notify-user/notify-user.use-case';
import { NotifyUsersUseCase } from './application/use-cases/notify-users/notify-users.use-case';
import { LocalNotificationsRepositoryModule } from './infrastructure/persistence/local/local-notifications-repository.module';
import { LocalNotificationsRepository } from './infrastructure/persistence/local/local-notifications.repository';
import { NotificationDtoMapper } from './presenters/http/mappers/notification-dto.mapper';
import { NotificationsController } from './presenters/http/notifications.controller';

@Module({
  imports: [LocalNotificationsRepositoryModule, StorageModule],
  controllers: [NotificationsController],
  providers: [
    {
      provide: NotificationsRepository,
      useExisting: LocalNotificationsRepository,
    },
    NotifyUsersUseCase,
    NotifyUserUseCase,
    FindNotificationUseCase,
    FindMyNotificationsUseCase,
    CountUnreadNotificationsUseCase,
    MarkNotificationReadUseCase,
    MarkNotificationUnreadUseCase,
    MarkAllNotificationsReadUseCase,
    DeleteExpiredNotificationsUseCase,
    DeleteWorkspaceNotificationsUseCase,
    DeleteTeamNotificationsUseCase,
    DeleteSkillNotificationsUseCase,
    DeleteKnowledgeBaseNotificationsUseCase,
    DownloadNotificationImageUseCase,
    NotificationDtoMapper,
  ],
  exports: [
    NotifyUsersUseCase,
    NotifyUserUseCase,
    FindNotificationUseCase,
    DeleteExpiredNotificationsUseCase,
    DeleteWorkspaceNotificationsUseCase,
    DeleteTeamNotificationsUseCase,
    DeleteSkillNotificationsUseCase,
    DeleteKnowledgeBaseNotificationsUseCase,
  ],
})
export class NotificationsModule {}
