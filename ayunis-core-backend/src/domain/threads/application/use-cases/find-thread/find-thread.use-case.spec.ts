import { randomUUID } from 'node:crypto';
import type { ContextService } from 'src/common/context/services/context.service';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import type { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import type { ThreadCompactionsRepository } from 'src/domain/threads/application/ports/thread-compactions.repository.port';
import { UnexpecteThreadError } from 'src/domain/threads/application/threads.errors';
import { FindThreadQuery } from './find-thread.query';
import { FindThreadUseCase } from './find-thread.use-case';

describe('FindThreadUseCase', () => {
  const threadCompactionsRepository = {
    findLatestByThreadId: jest.fn().mockResolvedValue(null),
  } as unknown as ThreadCompactionsRepository;

  it('rejects requests without a user context', async () => {
    const threadsRepository = {
      findOne: jest.fn(),
    } as unknown as jest.Mocked<ThreadsRepository>;
    const contextService = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as jest.Mocked<ContextService>;
    const useCase = new FindThreadUseCase(
      threadsRepository,
      threadCompactionsRepository,
      contextService,
    );

    await expect(
      useCase.execute(new FindThreadQuery(randomUUID())),
    ).rejects.toThrow(UnauthorizedAccessError);
    expect(threadsRepository.findOne).not.toHaveBeenCalled();
  });

  it('wraps unexpected repository failures', async () => {
    const userId = randomUUID();
    const threadsRepository = {
      findOne: jest.fn().mockRejectedValue(new Error('database unavailable')),
    } as unknown as jest.Mocked<ThreadsRepository>;
    const contextService = {
      get: jest.fn().mockReturnValue(userId),
    } as unknown as jest.Mocked<ContextService>;
    const useCase = new FindThreadUseCase(
      threadsRepository,
      threadCompactionsRepository,
      contextService,
    );

    await expect(
      useCase.execute(new FindThreadQuery(randomUUID())),
    ).rejects.toThrow(UnexpecteThreadError);
  });
});
