import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { escapeMarkdown } from 'src/common/util/markdown.util';
import { NotifyUsersCommand } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.command';
import { NotifyUsersUseCase } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.use-case';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import { WorkspaceMembersAddedEvent } from 'src/domain/workspaces/application/events/workspace-members-added.event';
import { FindUserByIdQuery } from 'src/iam/users/application/use-cases/find-user-by-id/find-user-by-id.query';
import { FindUserByIdUseCase } from 'src/iam/users/application/use-cases/find-user-by-id/find-user-by-id.use-case';

/** Tells users in their inbox that a colleague added them to a workspace. */
@Injectable()
export class WorkspaceMembersAddedListener {
  private readonly logger = new Logger(WorkspaceMembersAddedListener.name);

  constructor(
    private readonly findUserByIdUseCase: FindUserByIdUseCase,
    private readonly notifyUsersUseCase: NotifyUsersUseCase,
  ) {}

  // The members are already added and a retry would skip them, so a
  // notification that cannot be sent must not fail the request.
  @OnEvent(WorkspaceMembersAddedEvent.EVENT_NAME)
  async handle(event: WorkspaceMembersAddedEvent): Promise<void> {
    try {
      await this.notify(event);
    } catch (error) {
      this.logger.error(
        {
          workspaceId: event.workspaceId,
          recipients: event.userIds.length,
          err: error as Error,
        },
        'Could not notify the added workspace members',
      );
    }
  }

  private async notify(event: WorkspaceMembersAddedEvent): Promise<void> {
    const addedBy = await this.findUserByIdUseCase.execute(
      new FindUserByIdQuery(event.addedByUserId),
    );
    // German, like the other texts the backend writes to users. The name stays
    // out of the headline because workspace names may be longer than one.
    await this.notifyUsersUseCase.execute(
      new NotifyUsersCommand({
        userIds: event.userIds,
        orgId: event.orgId,
        subject: {
          kind: NotificationSubject.WORKSPACE,
          workspaceId: event.workspaceId,
        },
        headline: 'Sie wurden zu einem Arbeitsbereich hinzugefügt',
        subheadline: event.workspaceName,
        body: `${escapeMarkdown(addedBy.name)} hat Sie zum Arbeitsbereich „${escapeMarkdown(event.workspaceName)}“ hinzugefügt.`,
      }),
    );
  }
}
