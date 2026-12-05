import { randomUUID } from 'crypto';
import { Logger } from '@nestjs/common';
import { TEST_ORG_ID } from 'src/domain/notifications/application/testing/notification.fixtures';
import type { NotifyUsersCommand } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.command';
import type { NotifyUsersUseCase } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.use-case';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import { WorkspaceMembersAddedEvent } from 'src/domain/workspaces/application/events/workspace-members-added.event';
import type { FindUserByIdUseCase } from 'src/iam/users/application/use-cases/find-user-by-id/find-user-by-id.use-case';
import { WorkspaceMembersAddedListener } from './workspace-members-added.listener';

const anna = randomUUID();
const ben = randomUUID();
const clara = randomUUID();
const workspaceId = randomUUID();

describe(WorkspaceMembersAddedListener.name, () => {
  function setup() {
    const findUserById = {
      execute: jest.fn().mockResolvedValue({ id: anna, name: 'Anna Schmidt' }),
    };
    const notifyUsers = {
      execute: jest
        .fn<Promise<void>, [NotifyUsersCommand]>()
        .mockResolvedValue(undefined),
    };
    const listener = new WorkspaceMembersAddedListener(
      findUserById as unknown as FindUserByIdUseCase,
      notifyUsers as unknown as NotifyUsersUseCase,
    );
    return { listener, notifyUsers };
  }

  const added = new WorkspaceMembersAddedEvent(
    workspaceId,
    'Bürgeranfragen',
    TEST_ORG_ID,
    anna,
    [ben, clara],
  );

  it('sends the added users one organization notification naming the workspace and who added them', async () => {
    const { listener, notifyUsers } = setup();

    await listener.handle(added);

    expect(notifyUsers.execute).toHaveBeenCalledTimes(1);
    expect(notifyUsers.execute.mock.calls[0][0]).toMatchObject({
      userIds: [ben, clara],
      orgId: TEST_ORG_ID,
      subject: { kind: NotificationSubject.WORKSPACE, workspaceId },
      headline: 'Sie wurden zu einem Arbeitsbereich hinzugefügt',
      subheadline: 'Bürgeranfragen',
      body: 'Anna Schmidt hat Sie zum Arbeitsbereich „Bürgeranfragen“ hinzugefügt.',
    });
  });

  it('does not fail adding the members when the notification cannot be sent', async () => {
    const { listener, notifyUsers } = setup();
    notifyUsers.execute.mockRejectedValue(new Error('connection lost'));
    jest.spyOn(Logger.prototype, 'error').mockImplementation();

    await expect(listener.handle(added)).resolves.toBeUndefined();
  });
});
