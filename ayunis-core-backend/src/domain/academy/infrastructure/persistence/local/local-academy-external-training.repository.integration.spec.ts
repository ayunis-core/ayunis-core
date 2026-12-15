import { randomUUID } from 'crypto';
import { In } from 'typeorm';
import { AcademyExternalTraining } from 'src/domain/academy/domain/academy-external-training.entity';
import { AcademyExternalTrainingRecord } from 'src/domain/academy/infrastructure/persistence/local/schema/academy-external-training.record';
import { AcademyMapper } from 'src/domain/academy/infrastructure/persistence/local/mappers/academy.mapper';
import type { AcademyPersistenceHarness } from 'src/domain/academy/testing/academy-persistence.harness';
import { createAcademyPersistenceHarness } from 'src/domain/academy/testing/academy-persistence.harness';
import { LocalAcademyExternalTrainingRepository } from './local-academy-external-training.repository';

describe('external trainings in bulk against Postgres', () => {
  let harness: AcademyPersistenceHarness;
  let repository: LocalAcademyExternalTrainingRepository;

  const firstAdmin = randomUUID();
  const secondAdmin = randomUUID();
  const training = (
    userId: ReturnType<typeof randomUUID>,
    completedAt: string,
    recordedByUserId = firstAdmin,
  ) =>
    new AcademyExternalTraining({
      userId,
      completedAt: new Date(completedAt),
      recordedByUserId,
    });

  beforeAll(async () => {
    harness = await createAcademyPersistenceHarness();
    repository = new LocalAcademyExternalTrainingRepository(
      harness.txHost,
      new AcademyMapper(),
    );
  });

  afterAll(async () => {
    await harness.destroy();
  });

  const rowsOf = (userIds: ReturnType<typeof randomUUID>[]) =>
    harness.dataSource
      .getRepository(AcademyExternalTrainingRecord)
      .find({ where: { userId: In(userIds) } });

  it('writes new members and changed days, skips days already on record, and says which it wrote', async () => {
    const [changed, sameDay, untouched, fresh] = Array.from({ length: 4 }, () =>
      randomUUID(),
    );
    await repository.upsertManyWhenDayDiffers([
      training(changed, '2026-10-01T00:00:00.000Z'),
      training(sameDay, '2026-11-20T00:00:00.000Z'),
      training(untouched, '2026-10-02T00:00:00.000Z'),
    ]);
    const before = new Map(
      (await rowsOf([changed, sameDay, untouched])).map((row) => [
        row.userId,
        row,
      ]),
    );

    const written = await repository.upsertManyWhenDayDiffers([
      training(changed, '2026-11-20T00:00:00.000Z', secondAdmin),
      training(sameDay, '2026-11-20T00:00:00.000Z', secondAdmin),
      training(fresh, '2026-11-20T00:00:00.000Z', secondAdmin),
    ]);

    expect(written).toEqual(new Set([changed, fresh]));
    const found = await rowsOf([changed, sameDay, untouched, fresh]);
    const byUser = new Map(found.map((row) => [row.userId, row]));
    expect(found).toHaveLength(4);
    expect(byUser.get(changed)).toMatchObject({
      id: before.get(changed)?.id,
      createdAt: before.get(changed)?.createdAt,
      completedAt: new Date('2026-11-20T00:00:00.000Z'),
      recordedByUserId: secondAdmin,
    });
    expect(byUser.get(sameDay)).toMatchObject({
      id: before.get(sameDay)?.id,
      recordedByUserId: firstAdmin,
    });
    expect(byUser.get(untouched)).toMatchObject({
      completedAt: new Date('2026-10-02T00:00:00.000Z'),
      recordedByUserId: firstAdmin,
    });
    expect(byUser.get(fresh)).toMatchObject({
      completedAt: new Date('2026-11-20T00:00:00.000Z'),
      recordedByUserId: secondAdmin,
    });
  });

  it('does nothing for an empty list', async () => {
    await expect(repository.upsertManyWhenDayDiffers([])).resolves.toEqual(
      new Set(),
    );
  });
});
