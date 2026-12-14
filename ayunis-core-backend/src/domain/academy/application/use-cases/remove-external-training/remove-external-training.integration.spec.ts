import { randomUUID } from 'crypto';
import { CalendarDay } from 'src/common/types/calendar-day';
import { AcademyExternalTraining } from 'src/domain/academy/domain/academy-external-training.entity';
import { GetAcademyCompletionQuery } from 'src/domain/academy/application/use-cases/get-academy-completion/get-academy-completion.query';
import { GetAcademyCompletionUseCase } from 'src/domain/academy/application/use-cases/get-academy-completion/get-academy-completion.use-case';
import { SetExternalTrainingCommand } from 'src/domain/academy/application/use-cases/set-external-training/set-external-training.command';
import { SetExternalTrainingUseCase } from 'src/domain/academy/application/use-cases/set-external-training/set-external-training.use-case';
import { AcademyCompletion } from 'src/domain/academy/domain/academy-completion.entity';
import { LocalAcademyCompletionRepository } from 'src/domain/academy/infrastructure/persistence/local/local-academy-completion.repository';
import { LocalAcademyExternalTrainingRepository } from 'src/domain/academy/infrastructure/persistence/local/local-academy-external-training.repository';
import { AcademyMapper } from 'src/domain/academy/infrastructure/persistence/local/mappers/academy.mapper';
import { AcademyExternalTrainingRecord } from 'src/domain/academy/infrastructure/persistence/local/schema/academy-external-training.record';
import type { AcademyPersistenceHarness } from 'src/domain/academy/testing/academy-persistence.harness';
import { createAcademyPersistenceHarness } from 'src/domain/academy/testing/academy-persistence.harness';
import { RemoveExternalTrainingCommand } from './remove-external-training.command';
import { RemoveExternalTrainingUseCase } from './remove-external-training.use-case';

function daysAgo(days: number): CalendarDay {
  const day = CalendarDay.parse(
    new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10),
  );
  if (!day) throw new Error('not a calendar day');
  return day;
}

describe('external training against Postgres', () => {
  let harness: AcademyPersistenceHarness;
  let completionRepository: LocalAcademyCompletionRepository;
  let trainingRepository: LocalAcademyExternalTrainingRepository;
  let setTraining: SetExternalTrainingUseCase;
  let removeTraining: RemoveExternalTrainingUseCase;
  let getCompletion: GetAcademyCompletionUseCase;

  const adminId = randomUUID();

  beforeAll(async () => {
    harness = await createAcademyPersistenceHarness();
    const mapper = new AcademyMapper();
    completionRepository = new LocalAcademyCompletionRepository(
      harness.txHost,
      mapper,
    );
    trainingRepository = new LocalAcademyExternalTrainingRepository(
      harness.txHost,
      mapper,
    );
    setTraining = new SetExternalTrainingUseCase(trainingRepository);
    removeTraining = new RemoveExternalTrainingUseCase(trainingRepository);
    getCompletion = new GetAcademyCompletionUseCase(completionRepository);
  });

  afterAll(async () => {
    await harness.destroy();
  });

  function record(
    userId: ReturnType<typeof randomUUID>,
    completedOn: CalendarDay,
  ) {
    return setTraining.execute(
      new SetExternalTrainingCommand({
        userId,
        completedOn,
        recordedByUserId: adminId,
      }),
    );
  }

  function completionOf(userId: ReturnType<typeof randomUUID>) {
    return getCompletion.execute(new GetAcademyCompletionQuery({ userId }));
  }

  function rowsOf(userId: ReturnType<typeof randomUUID>) {
    return harness.dataSource
      .getRepository(AcademyExternalTrainingRecord)
      .find({ where: { userId } });
  }

  it('keeps one row per member when the day is recorded, changed and recorded again', async () => {
    const userId = randomUUID();

    await expect(record(userId, daysAgo(30))).resolves.toEqual({
      changed: true,
    });
    await expect(record(userId, daysAgo(10))).resolves.toEqual({
      changed: true,
    });
    await expect(record(userId, daysAgo(10))).resolves.toEqual({
      changed: false,
    });

    const rows = await rowsOf(userId);
    expect(rows).toHaveLength(1);
    expect(rows[0].recordedByUserId).toBe(adminId);
    expect((await completionOf(userId)).isExternal).toBe(true);
  });

  it('writes nothing, in the one statement, when another admin records the day already on record', async () => {
    const userId = randomUUID();
    const completedAt = AcademyExternalTraining.startOf(daysAgo(10));
    const writeBy = (recordedByUserId: ReturnType<typeof randomUUID>) =>
      trainingRepository.upsertWhenDayDiffers(
        new AcademyExternalTraining({ userId, completedAt, recordedByUserId }),
      );

    await expect(writeBy(adminId)).resolves.toBe(true);
    const [first] = await rowsOf(userId);
    await expect(writeBy(randomUUID())).resolves.toBe(false);

    const rows = await rowsOf(userId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: first.id,
      recordedByUserId: adminId,
      createdAt: first.createdAt,
    });
  });

  it('replaces the day and who recorded it, on the same row, when the day differs', async () => {
    const userId = randomUUID();
    const otherAdminId = randomUUID();
    await trainingRepository.upsertWhenDayDiffers(
      new AcademyExternalTraining({
        userId,
        completedAt: AcademyExternalTraining.startOf(daysAgo(30)),
        recordedByUserId: adminId,
      }),
    );
    const [first] = await rowsOf(userId);

    await expect(
      trainingRepository.upsertWhenDayDiffers(
        new AcademyExternalTraining({
          userId,
          completedAt: AcademyExternalTraining.startOf(daysAgo(10)),
          recordedByUserId: otherAdminId,
        }),
      ),
    ).resolves.toBe(true);

    const rows = await rowsOf(userId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: first.id,
      completedAt: AcademyExternalTraining.startOf(daysAgo(10)),
      recordedByUserId: otherAdminId,
    });
  });

  it('removing the training of a member without an academy completion leaves nothing', async () => {
    const userId = randomUUID();
    await record(userId, daysAgo(5));

    await removeTraining.execute(new RemoveExternalTrainingCommand({ userId }));

    await expect(rowsOf(userId)).resolves.toEqual([]);
    await expect(completionOf(userId)).resolves.toEqual({
      completedAt: null,
      expiresAt: null,
      isExternal: false,
    });
  });

  it('recording and removing a training never changes the academy completion beside it', async () => {
    const userId = randomUUID();
    const academyCompletedAt = new Date(Date.now() - 500 * 86_400_000);
    await completionRepository.upsert(
      new AcademyCompletion({ userId, completedAt: academyCompletedAt }),
    );

    await record(userId, daysAgo(5));
    expect((await completionOf(userId)).isExternal).toBe(true);

    await removeTraining.execute(new RemoveExternalTrainingCommand({ userId }));

    const restored = await completionOf(userId);
    expect(restored.isExternal).toBe(false);
    expect(restored.completedAt?.getTime()).toBe(academyCompletedAt.getTime());
  });

  it('recording again after a removal starts from the new day only', async () => {
    const userId = randomUUID();
    await record(userId, daysAgo(40));
    await removeTraining.execute(new RemoveExternalTrainingCommand({ userId }));

    await record(userId, daysAgo(2));

    const rows = await rowsOf(userId);
    expect(rows).toHaveLength(1);
    expect(AcademyExternalTraining.dayOf(rows[0].completedAt)).toEqual(
      daysAgo(2),
    );
  });

  it('reads both dates in one statement, equal to what each table holds', async () => {
    const neither = randomUUID();
    const academyOnly = randomUUID();
    const externalOnly = randomUUID();
    const both = randomUUID();
    const academyAt = new Date('2026-07-31T09:15:00.000Z');
    for (const userId of [academyOnly, both]) {
      await completionRepository.upsert(
        new AcademyCompletion({ userId, completedAt: academyAt }),
      );
    }
    for (const userId of [externalOnly, both]) {
      await record(userId, daysAgo(30));
    }

    for (const userId of [neither, academyOnly, externalOnly, both]) {
      const [completion, [training]] = await Promise.all([
        completionRepository.findByUser(userId),
        rowsOf(userId),
      ]);
      await expect(
        completionRepository.findTrainingDatesByUser(userId),
      ).resolves.toEqual({
        academyCompletedAt: completion?.completedAt ?? null,
        externalTrainingCompletedAt: training?.completedAt ?? null,
      });
    }
    await expect(
      completionRepository.findTrainingDatesByUser(both),
    ).resolves.toEqual({
      academyCompletedAt: academyAt,
      externalTrainingCompletedAt: expect.any(Date) as Date,
    });
  });

  it('removing a training that does not exist is a no-op', async () => {
    await expect(
      removeTraining.execute(
        new RemoveExternalTrainingCommand({ userId: randomUUID() }),
      ),
    ).resolves.toBeUndefined();
  });
});
