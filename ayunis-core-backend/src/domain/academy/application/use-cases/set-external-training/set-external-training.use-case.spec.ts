import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { CalendarDay } from 'src/common/types/calendar-day';
import {
  ExternalTrainingDateInFutureError,
  ExternalTrainingDateOutsideValidityError,
  UnexpectedAcademyError,
} from 'src/domain/academy/application/academy.errors';
import { AcademyExternalTrainingRepository } from 'src/domain/academy/application/ports/academy-external-training.repository.port';
import { SetExternalTrainingCommand } from './set-external-training.command';
import { SetExternalTrainingUseCase } from './set-external-training.use-case';

function day(text: string): CalendarDay {
  const parsed = CalendarDay.parse(text);
  if (!parsed) throw new Error(`${text} is not a calendar day`);
  return parsed;
}

describe('SetExternalTrainingUseCase', () => {
  let useCase: SetExternalTrainingUseCase;
  let repository: jest.Mocked<AcademyExternalTrainingRepository>;

  const userId = randomUUID();
  const adminId = randomUUID();

  beforeEach(async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-15T10:00:00.000Z'));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SetExternalTrainingUseCase,
        {
          provide: AcademyExternalTrainingRepository,
          useValue: {
            upsertWhenDayDiffers: jest.fn().mockResolvedValue(true),
            deleteByUser: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get(SetExternalTrainingUseCase);
    repository = module.get(AcademyExternalTrainingRepository);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  function execute(completedOn: string) {
    return useCase.execute(
      new SetExternalTrainingCommand({
        userId,
        completedOn: day(completedOn),
        recordedByUserId: adminId,
      }),
    );
  }

  it('records the day as midnight UTC, with the recording admin', async () => {
    await expect(execute('2026-11-20')).resolves.toEqual({ changed: true });

    expect(repository.upsertWhenDayDiffers).toHaveBeenCalledTimes(1);
    expect(repository.upsertWhenDayDiffers.mock.calls[0][0]).toMatchObject({
      userId,
      completedAt: new Date('2026-11-20T00:00:00.000Z'),
      recordedByUserId: adminId,
    });
  });

  it('accepts today', async () => {
    await expect(execute('2026-12-15')).resolves.toEqual({ changed: true });
  });

  it('refuses a day that has not begun in UTC', async () => {
    await expect(execute('2026-12-16')).rejects.toThrow(
      ExternalTrainingDateInFutureError,
    );
    expect(repository.upsertWhenDayDiffers).not.toHaveBeenCalled();
  });

  it('still refuses the new local day in the hours before UTC reaches it', async () => {
    // 00:30 on 16 December in Berlin.
    jest.setSystemTime(new Date('2026-12-15T23:30:00.000Z'));

    await expect(execute('2026-12-16')).rejects.toThrow(
      ExternalTrainingDateInFutureError,
    );
  });

  it('accepts the oldest day that is still within the validity period', async () => {
    await expect(execute('2025-12-16')).resolves.toEqual({ changed: true });
  });

  it('refuses a day whose validity period has already ended', async () => {
    await expect(execute('2025-12-15')).rejects.toThrow(
      ExternalTrainingDateOutsideValidityError,
    );
    expect(repository.upsertWhenDayDiffers).not.toHaveBeenCalled();
  });

  it('reports unchanged when the store wrote nothing because the day was already on record', async () => {
    repository.upsertWhenDayDiffers.mockResolvedValue(false);

    await expect(execute('2026-11-20')).resolves.toEqual({ changed: false });
  });

  it('wraps repository failures', async () => {
    repository.upsertWhenDayDiffers.mockRejectedValue(new Error('db down'));

    await expect(execute('2026-11-20')).rejects.toThrow(UnexpectedAcademyError);
  });
});
