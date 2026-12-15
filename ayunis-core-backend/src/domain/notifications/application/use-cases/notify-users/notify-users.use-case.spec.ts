import { randomUUID } from 'crypto';
import {
  createMockNotificationsRepository,
  TEST_ORG_ID,
  TEST_ROUTINE_ID,
  TEST_ROUTINE_THREAD_ID,
  TEST_USER_ID,
} from 'src/domain/notifications/testing/notification.fixtures';
import {
  NotificationInvalidError,
  NotificationLimitReachedError,
} from 'src/domain/notifications/application/notifications.errors';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import { NotificationType } from 'src/domain/notifications/domain/notification-type.enum';
import { NOTIFICATION_HEADLINE_MAX_LENGTH } from 'src/domain/notifications/domain/notifications.constants';
import type { RoutineNotificationSubject } from './notify-users.command';
import { NotifyUsersCommand } from './notify-users.command';
import { NotifyUsersUseCase } from './notify-users.use-case';

const anna = randomUUID();
const ben = randomUUID();
const workspaceId = randomUUID();
const linkId = randomUUID();

describe(NotifyUsersUseCase.name, () => {
  function setup() {
    const repository = createMockNotificationsRepository();
    return { repository, useCase: new NotifyUsersUseCase(repository) };
  }

  function aCommand(
    overrides: Partial<
      ConstructorParameters<typeof NotifyUsersCommand>[0]
    > = {},
  ) {
    return new NotifyUsersCommand({
      userIds: [anna, ben],
      orgId: TEST_ORG_ID,
      subject: { kind: NotificationSubject.WORKSPACE, workspaceId },
      headline: '  Sie wurden zu einem Arbeitsbereich hinzugefügt ',
      subheadline: 'Bürgeranfragen',
      body: 'Clara hat Sie zum Arbeitsbereich „Bürgeranfragen“ hinzugefügt.',
      ...overrides,
    });
  }

  function aRoutineCommand(subject: Partial<RoutineNotificationSubject> = {}) {
    return aCommand({
      userIds: [TEST_USER_ID],
      subject: {
        kind: NotificationSubject.ROUTINE,
        routineId: TEST_ROUTINE_ID,
        routineThreadId: TEST_ROUTINE_THREAD_ID,
        failed: false,
        ...subject,
      },
      headline: 'Neue Verordnung zur Grundsteuer',
      subheadline: 'GVBl. NRW vom 07.11.2026',
      body: 'Die [Verordnung](https://recht.nrw.de/gvbl/2026-11-07) ändert die Hebesätze.',
    });
  }

  it('writes one unread workspace notification per recipient in a single insert', async () => {
    const { repository, useCase } = setup();

    const sent = await useCase.execute(
      aCommand({ userIds: [anna, ben, anna] }),
    );

    expect(repository.createMany).toHaveBeenCalledTimes(1);
    const written = repository.createMany.mock.calls[0][0];
    expect(written).toEqual(sent);
    expect(written.map(({ userId }) => userId)).toEqual([anna, ben]);
    for (const notification of written) {
      expect(notification).toMatchObject({
        orgId: TEST_ORG_ID,
        subject: NotificationSubject.WORKSPACE,
        type: NotificationType.ORGANIZATION,
        headline: 'Sie wurden zu einem Arbeitsbereich hinzugefügt',
        subheadline: 'Bürgeranfragen',
        workspaceId,
        readAt: null,
      });
    }
  });

  it.each([
    [{ kind: NotificationSubject.SKILL, skillId: linkId }, 'skillId'],
    [{ kind: NotificationSubject.TEAM, teamId: linkId }, 'teamId'],
    [
      {
        kind: NotificationSubject.INTEGRATION,
        mcpIntegrationId: linkId,
      },
      'mcpIntegrationId',
    ],
  ] as const)(
    'writes a %o subject as an organization notification of every recipient in a single insert',
    async (subject, link) => {
      const { repository, useCase } = setup();

      await useCase.execute(aCommand({ subject }));

      expect(repository.createMany).toHaveBeenCalledTimes(1);
      const written = repository.createMany.mock.calls[0][0];
      expect(written.map(({ userId }) => userId)).toEqual([anna, ben]);
      for (const notification of written) {
        expect(notification).toMatchObject({
          subject: subject.kind,
          type: NotificationType.ORGANIZATION,
          [link]: linkId,
        });
      }
    },
  );

  it('writes nothing without recipients', async () => {
    const { repository, useCase } = setup();

    await expect(useCase.execute(aCommand({ userIds: [] }))).resolves.toEqual(
      [],
    );
    expect(repository.createMany).not.toHaveBeenCalled();
  });

  it.each([
    ['an empty headline', { headline: '   ' }],
    ['an empty body', { body: ' ' }],
    [
      'a headline over the limit',
      { headline: 'A'.repeat(NOTIFICATION_HEADLINE_MAX_LENGTH + 1) },
    ],
    ['a blank subheadline', { subheadline: '  ' }],
  ])('rejects %s without writing', async (_label, overrides) => {
    const { repository, useCase } = setup();

    await expect(useCase.execute(aCommand(overrides))).rejects.toThrow(
      NotificationInvalidError,
    );
    expect(repository.createMany).not.toHaveBeenCalled();
  });

  describe('routine subject', () => {
    it("shows a routine's finding as type routine, linked to the routine and its run", async () => {
      const { useCase } = setup();

      const [sent] = await useCase.execute(aRoutineCommand());

      expect(sent).toMatchObject({
        userId: TEST_USER_ID,
        subject: NotificationSubject.ROUTINE,
        type: NotificationType.ROUTINE,
        routineId: TEST_ROUTINE_ID,
        routineThreadId: TEST_ROUTINE_THREAD_ID,
      });
    });

    it('shows a failed run as type routine_error', async () => {
      const { useCase } = setup();

      const [sent] = await useCase.execute(
        aRoutineCommand({ failed: true, routineThreadId: null }),
      );

      expect(sent).toMatchObject({
        type: NotificationType.ROUTINE_ERROR,
        routineThreadId: null,
      });
    });

    it('counts against the run limit on the routine thread when one is given', async () => {
      const { repository, useCase } = setup();

      await useCase.execute(aRoutineCommand({ limitPerRun: 3 }));

      expect(repository.createWithinRoutineThreadLimit).toHaveBeenCalledWith(
        [expect.objectContaining({ userId: TEST_USER_ID })],
        TEST_ROUTINE_THREAD_ID,
        3,
      );
      expect(repository.createMany).not.toHaveBeenCalled();
    });

    it('refuses a notification once the run reached its limit', async () => {
      const { repository, useCase } = setup();
      repository.createWithinRoutineThreadLimit.mockResolvedValue(false);

      await expect(
        useCase.execute(aRoutineCommand({ limitPerRun: 3 })),
      ).rejects.toThrow(NotificationLimitReachedError);
    });

    it('rejects a limit without a routine thread to count against', async () => {
      const { repository, useCase } = setup();

      await expect(
        useCase.execute(
          aRoutineCommand({ routineThreadId: null, limitPerRun: 3 }),
        ),
      ).rejects.toThrow(NotificationInvalidError);
      expect(repository.createWithinRoutineThreadLimit).not.toHaveBeenCalled();
      expect(repository.createMany).not.toHaveBeenCalled();
    });
  });
});
