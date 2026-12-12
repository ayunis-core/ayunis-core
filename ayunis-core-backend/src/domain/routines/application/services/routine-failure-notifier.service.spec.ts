import type { UUID } from 'crypto';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import {
  aRoutine,
  TEST_ORG_ID,
  TEST_ROUTINE_ID,
  TEST_USER_ID,
} from 'src/domain/routines/application/testing/routine.fixtures';
import { RoutineFailureNotifier } from './routine-failure-notifier.service';

const THREAD_ID = '77777777-7777-4777-8777-777777777777' as UUID;

describe('RoutineFailureNotifier', () => {
  function setup() {
    const notifyUser = { execute: jest.fn().mockResolvedValue({}) };
    const notifier = new RoutineFailureNotifier(
      notifyUser as never,
      { frontend: { baseUrl: 'https://core.example.test' } } as never,
    );
    return { notifyUser, notifier };
  }

  it("posts an error notification to the owner's inbox linking to the routine thread", async () => {
    const { notifyUser, notifier } = setup();

    await notifier.notify({
      routine: aRoutine(),
      failureReason: 'timeout',
      paused: false,
      routineThreadId: THREAD_ID,
    });

    expect(notifyUser.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: TEST_USER_ID,
        orgId: TEST_ORG_ID,
        subject: {
          kind: NotificationSubject.ROUTINE,
          routineId: TEST_ROUTINE_ID,
          routineThreadId: THREAD_ID,
          failed: true,
        },
        headline: 'Routine „Verkündungsplattform“ fehlgeschlagen',
      }),
    );
  });

  it('says the routine is paused and links to the routines page', async () => {
    const { notifyUser, notifier } = setup();

    await notifier.notify({
      routine: aRoutine(),
      failureReason: 'timeout',
      paused: true,
      routineThreadId: null,
    });

    const [command] = notifyUser.execute.mock.calls[0] as [
      {
        headline: string;
        body: string;
        subject: { routineThreadId: UUID | null };
      },
    ];
    expect(command.headline).toBe('Routine „Verkündungsplattform“ pausiert');
    expect(command.body).toContain(
      '[Routinen](https://core.example.test/routines)',
    );
    expect(command.subject.routineThreadId).toBeNull();
  });

  it('never fails the run bookkeeping when the notification cannot be posted', async () => {
    const { notifyUser, notifier } = setup();
    notifyUser.execute.mockRejectedValue(new Error('Connection lost'));

    await expect(
      notifier.notify({
        routine: aRoutine(),
        failureReason: 'timeout',
        paused: false,
        routineThreadId: null,
      }),
    ).resolves.toBeUndefined();
  });
});
