import { randomUUID } from 'crypto';
import { UserRole } from 'src/common/context/role.object';
import { CalendarDay } from 'src/common/types/calendar-day';
import { ExternalTrainingDateInFutureError } from 'src/domain/academy/application/academy.errors';
import type { GetAcademyContentUseCase } from 'src/domain/academy/application/use-cases/get-academy-content/get-academy-content.use-case';
import type { GetAcademyProgressUseCase } from 'src/domain/academy/application/use-cases/get-academy-progress/get-academy-progress.use-case';
import type { RemoveExternalTrainingUseCase } from 'src/domain/academy/application/use-cases/remove-external-training/remove-external-training.use-case';
import type { SetExternalTrainingUseCase } from 'src/domain/academy/application/use-cases/set-external-training/set-external-training.use-case';
import { OrgMemberNotFoundError } from 'src/iam/academy-access/application/academy-access.errors';
import { OrgMemberResolver } from 'src/iam/academy-access/application/services/org-member-resolver.service';
import { GetOrgMemberExternalTrainingQuery } from 'src/iam/academy-access/application/use-cases/get-org-member-external-training/get-org-member-external-training.query';
import { GetOrgMemberExternalTrainingUseCase } from 'src/iam/academy-access/application/use-cases/get-org-member-external-training/get-org-member-external-training.use-case';
import { RemoveOrgMemberExternalTrainingCommand } from 'src/iam/academy-access/application/use-cases/remove-org-member-external-training/remove-org-member-external-training.command';
import { RemoveOrgMemberExternalTrainingUseCase } from 'src/iam/academy-access/application/use-cases/remove-org-member-external-training/remove-org-member-external-training.use-case';
import type { FindUsersByIdsUseCase } from 'src/iam/users/application/use-cases/find-users-by-ids/find-users-by-ids.use-case';
import { User } from 'src/iam/users/domain/user.entity';
import { SetOrgMemberExternalTrainingCommand } from './set-org-member-external-training.command';
import { SetOrgMemberExternalTrainingUseCase } from './set-org-member-external-training.use-case';

describe('external training of an org member', () => {
  const orgId = randomUUID();
  const adminUserId = randomUUID();
  const [firstChapterId, secondChapterId] = [randomUUID(), randomUUID()];
  const member = new User({
    email: 'anna@example.com',
    emailVerified: true,
    passwordHash: 'hash',
    role: UserRole.USER,
    orgId,
    name: 'Anna Schmidt',
    hasAcceptedMarketing: false,
  });
  const completedOn = CalendarDay.ofInstant(
    new Date('2026-03-15T12:00:00Z'),
    'UTC',
  );

  const findUsers = { execute: jest.fn() };
  const setTraining = { execute: jest.fn() };
  const removeTraining = { execute: jest.fn() };
  const getContent = { execute: jest.fn() };
  const getProgress = { execute: jest.fn() };
  const resolver = new OrgMemberResolver(
    findUsers as unknown as FindUsersByIdsUseCase,
  );
  const setUseCase = new SetOrgMemberExternalTrainingUseCase(
    resolver,
    setTraining as unknown as SetExternalTrainingUseCase,
  );
  const removeUseCase = new RemoveOrgMemberExternalTrainingUseCase(
    resolver,
    removeTraining as unknown as RemoveExternalTrainingUseCase,
  );
  const getUseCase = new GetOrgMemberExternalTrainingUseCase(
    resolver,
    getContent as unknown as GetAcademyContentUseCase,
    getProgress as unknown as GetAcademyProgressUseCase,
  );

  const set = (userId = member.id) =>
    setUseCase.execute(
      new SetOrgMemberExternalTrainingCommand({
        orgId,
        adminUserId,
        userId,
        completedOn,
      }),
    );
  const remove = (userId = member.id) =>
    removeUseCase.execute(
      new RemoveOrgMemberExternalTrainingCommand({ orgId, userId }),
    );
  const get = (userId = member.id) =>
    getUseCase.execute(
      new GetOrgMemberExternalTrainingQuery({ orgId, userId }),
    );

  beforeEach(() => {
    jest.clearAllMocks();
    findUsers.execute.mockResolvedValue([member]);
    setTraining.execute.mockResolvedValue({ changed: true });
    getContent.execute.mockResolvedValue([
      { id: firstChapterId, title: 'Grundlagen' },
      { id: secondChapterId, title: 'Verantwortung' },
    ]);
    getProgress.execute.mockResolvedValue({
      chapters: [
        { chapterId: firstChapterId, confirmed: true, confirmationValid: true },
      ],
      externalTrainingCompletedOn: completedOn,
    });
  });

  it('records the day for the member as the acting admin', async () => {
    await set();

    expect(setTraining.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: member.id,
        completedOn,
        recordedByUserId: adminUserId,
      }),
    );
  });

  it('removes the training of the member', async () => {
    await remove();

    expect(removeTraining.execute).toHaveBeenCalledWith(
      expect.objectContaining({ userId: member.id }),
    );
  });

  it('reads the recorded day beside every chapter in Academy order', async () => {
    await expect(get()).resolves.toEqual({
      completedOn,
      chapters: [
        {
          chapterId: firstChapterId,
          title: 'Grundlagen',
          confirmedInAcademy: true,
        },
        {
          chapterId: secondChapterId,
          title: 'Verantwortung',
          confirmedInAcademy: false,
        },
      ],
    });
  });

  it('does not count a confirmation that has aged out as confirmed in the Academy', async () => {
    getProgress.execute.mockResolvedValue({
      chapters: [
        {
          chapterId: firstChapterId,
          confirmed: true,
          confirmationValid: false,
        },
      ],
      externalTrainingCompletedOn: null,
    });

    const training = await get();

    expect(training.completedOn).toBeNull();
    expect(training.chapters.map((c) => c.confirmedInAcademy)).toEqual([
      false,
      false,
    ]);
  });

  describe.each([
    ['an unknown user', () => findUsers.execute.mockResolvedValue([])],
    [
      'a member of another org',
      () =>
        findUsers.execute.mockResolvedValue([
          Object.assign(Object.create(User.prototype), member, {
            orgId: randomUUID(),
          }),
        ]),
    ],
  ])('for %s', (_name, arrange) => {
    beforeEach(arrange);

    it('refuses to record, remove or read, and touches nothing', async () => {
      await expect(set()).rejects.toThrow(OrgMemberNotFoundError);
      await expect(remove()).rejects.toThrow(OrgMemberNotFoundError);
      await expect(get()).rejects.toThrow(OrgMemberNotFoundError);

      expect(setTraining.execute).not.toHaveBeenCalled();
      expect(removeTraining.execute).not.toHaveBeenCalled();
      expect(getProgress.execute).not.toHaveBeenCalled();
    });
  });

  it('passes a rejected date through unchanged', async () => {
    setTraining.execute.mockRejectedValue(
      new ExternalTrainingDateInFutureError(),
    );

    await expect(set()).rejects.toThrow(ExternalTrainingDateInFutureError);
  });
});
