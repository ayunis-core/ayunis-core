import { randomUUID } from 'crypto';
import { CalendarDay } from 'src/common/types/calendar-day';
import type { AcademyExternalTraining } from 'src/domain/academy/domain/academy-external-training.entity';
import { SetExternalTrainingsCommand } from './set-external-trainings.command';
import {
  SetExternalTrainingsOutcome as Outcome,
  SetExternalTrainingsUseCase,
} from './set-external-trainings.use-case';

describe('recording external trainings for several members at once', () => {
  const adminId = randomUUID();
  const now = new Date('2026-12-15T10:00:00.000Z');
  const day = (text: string) => {
    const parsed = CalendarDay.parse(text);
    if (!parsed) throw new Error(`not a day: ${text}`);
    return parsed;
  };

  const repository = {
    upsertWhenDayDiffers: jest.fn(),
    upsertManyWhenDayDiffers: jest.fn(),
    deleteByUser: jest.fn(),
  };
  const useCase = new SetExternalTrainingsUseCase(repository);
  const run = (
    entries: {
      userId: ReturnType<typeof randomUUID>;
      completedOn: CalendarDay;
    }[],
  ) =>
    useCase.execute(
      new SetExternalTrainingsCommand({ recordedByUserId: adminId, entries }),
    );

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now });
    repository.upsertManyWhenDayDiffers.mockImplementation(
      (trainings: AcademyExternalTraining[]) =>
        Promise.resolve(new Set(trainings.map(({ userId }) => userId))),
    );
  });
  afterEach(() => jest.useRealTimers());

  it('writes the acceptable entries once and answers each entry from what the store wrote', async () => {
    const [fresh, changed, same, future, expired] = Array.from(
      { length: 5 },
      () => randomUUID(),
    );
    repository.upsertManyWhenDayDiffers.mockResolvedValue(
      new Set([fresh, changed]),
    );

    await expect(
      run([
        { userId: fresh, completedOn: day('2026-11-20') },
        { userId: future, completedOn: day('2026-12-17') },
        { userId: changed, completedOn: day('2026-11-20') },
        { userId: same, completedOn: day('2026-11-20') },
        { userId: expired, completedOn: day('2025-12-15') },
      ]),
    ).resolves.toEqual([
      Outcome.RECORDED,
      Outcome.DATE_IN_FUTURE,
      Outcome.RECORDED,
      Outcome.UNCHANGED,
      Outcome.DATE_OUTSIDE_VALIDITY,
    ]);

    expect(repository.upsertManyWhenDayDiffers).toHaveBeenCalledTimes(1);
    const [offered] = repository.upsertManyWhenDayDiffers.mock.calls[0] as [
      AcademyExternalTraining[],
    ];
    expect(
      offered.map(({ userId, completedAt, recordedByUserId }) => ({
        userId,
        completedAt,
        recordedByUserId,
      })),
    ).toEqual(
      [fresh, changed, same].map((userId) => ({
        userId,
        completedAt: new Date('2026-11-20T00:00:00.000Z'),
        recordedByUserId: adminId,
      })),
    );
  });

  it('offers the store nothing when no entry is acceptable', async () => {
    await expect(
      run([{ userId: randomUUID(), completedOn: day('2027-01-01') }]),
    ).resolves.toEqual([Outcome.DATE_IN_FUTURE]);

    expect(repository.upsertManyWhenDayDiffers).toHaveBeenCalledWith([]);
  });

  it('accepts the oldest day that is still valid', async () => {
    await expect(
      run([{ userId: randomUUID(), completedOn: day('2025-12-16') }]),
    ).resolves.toEqual([Outcome.RECORDED]);
  });

  it('wraps a failed write', async () => {
    repository.upsertManyWhenDayDiffers.mockRejectedValue(new Error('db down'));

    await expect(
      run([{ userId: randomUUID(), completedOn: day('2026-11-20') }]),
    ).rejects.toMatchObject({ code: 'UNEXPECTED_ACADEMY_ERROR' });
  });
});
