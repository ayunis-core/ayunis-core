import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { GetAcademyCompletionUseCase } from './get-academy-completion.use-case';
import { GetAcademyCompletionQuery } from './get-academy-completion.query';
import { AcademyCompletionRepository } from 'src/domain/academy/application/ports/academy-completion.repository.port';
import type { AcademyTrainingDates } from 'src/domain/academy/application/models/academy-training-dates.model';
import { UnexpectedAcademyError } from 'src/domain/academy/application/academy.errors';

describe('GetAcademyCompletionUseCase', () => {
  let useCase: GetAcademyCompletionUseCase;
  let completionRepository: jest.Mocked<AcademyCompletionRepository>;

  const userId = randomUUID();

  let dates: { -readonly [K in keyof AcademyTrainingDates]: Date | null };

  beforeEach(async () => {
    dates = { academyCompletedAt: null, externalTrainingCompletedAt: null };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetAcademyCompletionUseCase,
        {
          provide: AcademyCompletionRepository,
          useValue: {
            findByUser: jest.fn(),
            findTrainingDatesByUser: jest.fn().mockImplementation(() => dates),
            upsert: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get(GetAcademyCompletionUseCase);
    completionRepository = module.get(AcademyCompletionRepository);
  });

  afterEach(() => jest.clearAllMocks());

  function execute() {
    return useCase.execute(new GetAcademyCompletionQuery({ userId }));
  }

  function academyCompletedAt(completedAt: Date) {
    dates.academyCompletedAt = completedAt;
  }

  function externalTrainingCompletedAt(completedAt: Date) {
    dates.externalTrainingCompletedAt = completedAt;
  }

  it('reads both records in one repository call', async () => {
    await execute();

    expect(completionRepository.findTrainingDatesByUser).toHaveBeenCalledTimes(
      1,
    );
    expect(completionRepository.findTrainingDatesByUser).toHaveBeenCalledWith(
      userId,
    );
    expect(completionRepository.findByUser).not.toHaveBeenCalled();
  });

  it('returns nulls when the user has neither completed the academy nor an external training', async () => {
    await expect(execute()).resolves.toEqual({
      completedAt: null,
      expiresAt: null,
      isExternal: false,
    });
  });

  it('returns the academy completion with the validity period applied', async () => {
    const completedAt = new Date('2026-07-31T09:15:00.000Z');
    academyCompletedAt(completedAt);

    await expect(execute()).resolves.toEqual({
      completedAt,
      expiresAt: new Date('2027-07-31T09:15:00.000Z'),
      isExternal: false,
    });
  });

  it('returns an external training when it is all the user has', async () => {
    const completedAt = new Date('2026-11-20T00:00:00.000Z');
    externalTrainingCompletedAt(completedAt);

    await expect(execute()).resolves.toEqual({
      completedAt,
      expiresAt: new Date('2027-11-20T00:00:00.000Z'),
      isExternal: true,
    });
  });

  it('follows the external training when it is newer than the academy completion', async () => {
    academyCompletedAt(new Date('2025-03-01T09:00:00.000Z'));
    externalTrainingCompletedAt(new Date('2026-11-20T00:00:00.000Z'));

    await expect(execute()).resolves.toEqual({
      completedAt: new Date('2026-11-20T00:00:00.000Z'),
      expiresAt: new Date('2027-11-20T00:00:00.000Z'),
      isExternal: true,
    });
  });

  it('follows the academy completion when it is newer than the external training', async () => {
    academyCompletedAt(new Date('2026-12-01T09:00:00.000Z'));
    externalTrainingCompletedAt(new Date('2026-07-01T00:00:00.000Z'));

    await expect(execute()).resolves.toEqual({
      completedAt: new Date('2026-12-01T09:00:00.000Z'),
      expiresAt: new Date('2027-12-01T09:00:00.000Z'),
      isExternal: false,
    });
  });

  it('wraps repository failures', async () => {
    completionRepository.findTrainingDatesByUser.mockRejectedValue(
      new Error('db down'),
    );

    await expect(execute()).rejects.toThrow(UnexpectedAcademyError);
  });
});
