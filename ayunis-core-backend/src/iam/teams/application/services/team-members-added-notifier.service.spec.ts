import { randomUUID } from 'crypto';
import {
  aUserContext,
  createMockContextService,
} from 'src/common/context/testing/context.fixtures';
import type { NotifyUsersUseCase } from 'src/domain/notifications/application/use-cases/notify-users/notify-users.use-case';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import type { TeamsRepository } from 'src/iam/teams/application/ports/teams.repository.port';
import { Team } from 'src/iam/teams/domain/team.entity';
import { TeamMembersAddedNotifier } from './team-members-added-notifier.service';

describe(TeamMembersAddedNotifier.name, () => {
  const orgId = randomUUID();
  const actor = randomUUID();
  const anna = randomUUID();
  const ben = randomUUID();
  const team = new Team({ name: 'Bauamt', orgId });

  function setup() {
    const notifyUsers = { execute: jest.fn().mockResolvedValue([]) };
    const notifier = new TeamMembersAddedNotifier(
      {
        findById: jest.fn().mockResolvedValue(team),
      } as unknown as TeamsRepository,
      notifyUsers as unknown as NotifyUsersUseCase,
      createMockContextService(aUserContext({ userId: actor, orgId })),
    );
    return { notifier, notifyUsers };
  }

  it('notifies the added users but the one who added them, in one go', async () => {
    const { notifier, notifyUsers } = setup();

    await notifier.notify(team.id, [anna, actor, ben]);

    expect(notifyUsers.execute).toHaveBeenCalledTimes(1);
    expect(notifyUsers.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        userIds: [anna, ben],
        orgId,
        subject: { kind: NotificationSubject.TEAM, teamId: team.id },
        headline: 'Sie wurden zu einem Team hinzugefügt',
        subheadline: 'Bauamt',
        body: 'Sie wurden zum Team „Bauamt“ hinzugefügt.',
      }),
    );
  });

  it('notifies nobody when the caller only added themselves', async () => {
    const { notifier, notifyUsers } = setup();

    await notifier.notify(team.id, [actor]);

    expect(notifyUsers.execute).not.toHaveBeenCalled();
  });

  it('does not fail when the notifications cannot be sent', async () => {
    const { notifier, notifyUsers } = setup();
    notifyUsers.execute.mockRejectedValue(new Error('db down'));

    await expect(notifier.notify(team.id, [anna])).resolves.toBeUndefined();
  });
});
