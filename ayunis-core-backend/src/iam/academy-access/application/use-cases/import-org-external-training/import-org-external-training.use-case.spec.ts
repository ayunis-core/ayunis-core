import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { CalendarDay } from 'src/common/types/calendar-day';
import { UserRole } from 'src/common/context/role.object';
import {
  SetExternalTrainingsOutcome as Written,
  type SetExternalTrainingsUseCase,
} from 'src/domain/academy/application/use-cases/set-external-trainings/set-external-trainings.use-case';
import type { FindUsersByEmailsUseCase } from 'src/iam/users/application/use-cases/find-users-by-emails/find-users-by-emails.use-case';
import { User } from 'src/iam/users/domain/user.entity';
import { ImportOrgExternalTrainingCommand } from './import-org-external-training.command';
import {
  ExternalTrainingImportOutcome as Outcome,
  ImportOrgExternalTrainingUseCase,
} from './import-org-external-training.use-case';

describe('importing external trainings for an org', () => {
  const orgId = randomUUID();
  const adminUserId = randomUUID();
  const day = '2026-03-15';
  const calendarDay = CalendarDay.parse(day);

  const userIn = (org: UUID, email: string) =>
    new User({
      email,
      emailVerified: true,
      passwordHash: 'hash',
      role: UserRole.USER,
      orgId: org,
      name: email,
      hasAcceptedMarketing: false,
    });
  const anna = userIn(orgId, 'Anna@Example.com');
  const ben = userIn(orgId, 'ben@example.com');
  const carl = userIn(orgId, 'carl@example.com');
  const outsider = userIn(randomUUID(), 'outsider@example.com');

  const findUsers = { execute: jest.fn() };
  const setTraining = { execute: jest.fn() };
  const useCase = new ImportOrgExternalTrainingUseCase(
    findUsers as unknown as FindUsersByEmailsUseCase,
    setTraining as unknown as SetExternalTrainingsUseCase,
  );
  const run = (rows: { email: string; completedOn: string }[]) =>
    useCase.execute(
      new ImportOrgExternalTrainingCommand({ orgId, adminUserId, rows }),
    );

  beforeEach(() => {
    jest.resetAllMocks();
    findUsers.execute.mockResolvedValue([anna, ben, carl, outsider]);
    setTraining.execute.mockImplementation(
      ({ entries }: { entries: unknown[] }) =>
        Promise.resolve(entries.map(() => Written.RECORDED)),
    );
  });

  it('writes every applicable row in one call, as the admin, and keeps the file order in the answer', async () => {
    setTraining.execute.mockResolvedValue([
      Written.DATE_IN_FUTURE,
      Written.UNCHANGED,
    ]);

    await expect(
      run([
        { email: 'nobody@example.com', completedOn: day },
        { email: ' anna@example.COM ', completedOn: day },
        { email: 'ben@example.com', completedOn: '2026-02-30' },
        { email: 'anna@example.com', completedOn: day },
        { email: 'BEN@example.com', completedOn: day },
        { email: 'carl@example.com', completedOn: day },
      ]),
    ).resolves.toEqual([
      { email: 'nobody@example.com', outcome: Outcome.NOT_FOUND },
      { email: ' anna@example.COM ', outcome: Outcome.DATE_IN_FUTURE },
      { email: 'ben@example.com', outcome: Outcome.INVALID_DATE },
      { email: 'anna@example.com', outcome: Outcome.DUPLICATE },
      { email: 'BEN@example.com', outcome: Outcome.DUPLICATE },
      { email: 'carl@example.com', outcome: Outcome.UNCHANGED },
    ]);

    expect(findUsers.execute).toHaveBeenCalledTimes(1);
    expect(setTraining.execute).toHaveBeenCalledTimes(1);
    expect(setTraining.execute).toHaveBeenCalledWith({
      recordedByUserId: adminUserId,
      entries: [
        { userId: anna.id, completedOn: calendarDay },
        { userId: carl.id, completedOn: calendarDay },
      ],
    });
  });

  it('never passes on a member of another org and reports the row as not found', async () => {
    await expect(
      run([
        { email: 'outsider@example.com', completedOn: day },
        { email: 'ben@example.com', completedOn: day },
      ]),
    ).resolves.toEqual([
      { email: 'outsider@example.com', outcome: Outcome.NOT_FOUND },
      { email: 'ben@example.com', outcome: Outcome.IMPORTED },
    ]);

    expect(setTraining.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        entries: [{ userId: ben.id, completedOn: calendarDay }],
      }),
    );
  });

  it('asks for no write when no row can be applied', async () => {
    await expect(
      run([{ email: 'nobody@example.com', completedOn: day }]),
    ).resolves.toEqual([
      { email: 'nobody@example.com', outcome: Outcome.NOT_FOUND },
    ]);

    expect(setTraining.execute).toHaveBeenCalledWith(
      expect.objectContaining({ entries: [] }),
    );
  });

  it('fails the import on an error that is not about the row', async () => {
    setTraining.execute.mockRejectedValueOnce(new Error('database down'));

    await expect(
      run([{ email: 'ben@example.com', completedOn: day }]),
    ).rejects.toMatchObject({ code: 'ACADEMY_ACCESS_UNEXPECTED_ERROR' });
  });
});
