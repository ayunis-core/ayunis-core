import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';

jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () => (_target: unknown, _prop: string, descriptor: PropertyDescriptor) =>
      descriptor,
  TransactionHost: class TransactionHost {},
}));

import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { DeleteSourcesUseCase } from './delete-sources.use-case';
import { DeleteSourcesCommand } from './delete-sources.command';
import { CleanupSourceProcessingUseCase } from 'src/domain/sources/application/use-cases/cleanup-source-processing/cleanup-source-processing.use-case';
import { CleanupSourceProcessingCommand } from 'src/domain/sources/application/use-cases/cleanup-source-processing/cleanup-source-processing.command';
import {
  SourceRepository,
  type SourceDeletionTarget,
} from 'src/domain/sources/application/ports/source.repository.port';
import { TransactionHost } from '@nestjs-cls/transactional';
import { DeleteContentsUseCase } from 'src/domain/rag/indexers/application/use-cases/delete-contents/delete-contents.use-case';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';

function makeTarget(
  id: UUID,
  status: SourceStatus,
  storageKey: string | null = null,
): SourceDeletionTarget {
  return { id, status, storageKey };
}

describe('DeleteSourcesUseCase', () => {
  let useCase: DeleteSourcesUseCase;
  let mockSourceRepository: Record<string, jest.Mock>;
  let mockCleanupSourceProcessingUseCase: Record<string, jest.Mock>;
  let mockDeleteContentsUseCase: Record<string, jest.Mock>;
  const mockTxHost = { isTransactionActive: jest.fn().mockReturnValue(false) };

  const orgId = '123e4567-e89b-12d3-a456-426614174099' as UUID;

  beforeAll(async () => {
    mockSourceRepository = {
      findByIds: jest.fn().mockResolvedValue([]),
      findDeletionTargets: jest.fn().mockResolvedValue([]),
      deleteMany: jest.fn().mockResolvedValue(undefined),
    };
    mockCleanupSourceProcessingUseCase = {
      execute: jest.fn().mockResolvedValue(undefined),
    };
    mockDeleteContentsUseCase = {
      execute: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteSourcesUseCase,
        { provide: SourceRepository, useValue: mockSourceRepository },
        {
          provide: CleanupSourceProcessingUseCase,
          useValue: mockCleanupSourceProcessingUseCase,
        },
        { provide: TransactionHost, useValue: mockTxHost },
        {
          provide: DeleteContentsUseCase,
          useValue: mockDeleteContentsUseCase,
        },
      ],
    }).compile();

    useCase = module.get<DeleteSourcesUseCase>(DeleteSourcesUseCase);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockSourceRepository.findDeletionTargets.mockResolvedValue([]);
    mockSourceRepository.deleteMany.mockResolvedValue(undefined);
    mockCleanupSourceProcessingUseCase.execute.mockResolvedValue(undefined);
    mockTxHost.isTransactionActive.mockReturnValue(false);
  });

  it('should cancel and cleanup for processing sources in batch delete', async () => {
    const processingId = randomUUID();
    const readyId = randomUUID();

    mockSourceRepository.findDeletionTargets.mockResolvedValue([
      makeTarget(processingId, SourceStatus.PROCESSING),
      makeTarget(readyId, SourceStatus.READY),
    ]);

    await useCase.execute(
      new DeleteSourcesCommand([processingId, readyId], orgId),
    );

    expect(mockCleanupSourceProcessingUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ sourceIds: [processingId], orgId }),
    );
    // Both should be deleted from index and DB
    expect(mockDeleteContentsUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ documentIds: [processingId, readyId] }),
    );
    expect(mockSourceRepository.deleteMany).toHaveBeenCalledWith([
      processingId,
      readyId,
    ]);
  });

  it('leaves the originals to the sweep when a caller holds the transaction', async () => {
    const sourceId = randomUUID();
    mockSourceRepository.findDeletionTargets.mockResolvedValue([
      makeTarget(
        sourceId,
        SourceStatus.READY,
        `${orgId}/uploads/session/doc.pdf`,
      ),
    ]);
    mockTxHost.isTransactionActive.mockReturnValue(true);

    await useCase.execute(new DeleteSourcesCommand([sourceId], orgId));

    expect(mockSourceRepository.deleteMany).toHaveBeenCalledWith([sourceId]);
    expect(mockCleanupSourceProcessingUseCase.execute).not.toHaveBeenCalled();
  });

  it('cancels processing, then removes index entries, then rows, then releases the originals', async () => {
    const processingId = randomUUID();
    const readyId = randomUUID();
    const key = `${orgId}/uploads/session/table.xlsx`;
    mockSourceRepository.findDeletionTargets.mockResolvedValue([
      makeTarget(processingId, SourceStatus.PROCESSING, key),
      makeTarget(readyId, SourceStatus.READY, key),
      makeTarget(randomUUID(), SourceStatus.READY),
    ]);
    const steps: string[] = [];
    mockCleanupSourceProcessingUseCase.execute.mockImplementation(
      (command: CleanupSourceProcessingCommand) => {
        steps.push(
          command.sourceIds.length > 0 ? 'cancel processing' : 'release keys',
        );
        return Promise.resolve();
      },
    );
    mockDeleteContentsUseCase.execute.mockImplementation(() => {
      steps.push('index');
      return Promise.resolve();
    });
    mockSourceRepository.deleteMany.mockImplementation(() => {
      steps.push('rows');
      return Promise.resolve();
    });

    await useCase.execute(
      new DeleteSourcesCommand([processingId, readyId], orgId),
    );

    expect(steps).toEqual([
      'cancel processing',
      'index',
      'rows',
      'release keys',
    ]);
    expect(mockCleanupSourceProcessingUseCase.execute).toHaveBeenLastCalledWith(
      new CleanupSourceProcessingCommand([], orgId, [key, key]),
    );
  });

  it('never loads the full sources it deletes', async () => {
    const sourceId = randomUUID();
    mockSourceRepository.findDeletionTargets.mockResolvedValue([
      makeTarget(sourceId, SourceStatus.READY),
    ]);

    await useCase.execute(new DeleteSourcesCommand([sourceId], orgId));

    expect(mockSourceRepository.findDeletionTargets).toHaveBeenCalledWith([
      sourceId,
    ]);
    expect(mockSourceRepository.findByIds).not.toHaveBeenCalled();
  });

  it('should skip early when sourceIds is empty', async () => {
    await useCase.execute(new DeleteSourcesCommand([], orgId));

    expect(mockSourceRepository.findDeletionTargets).not.toHaveBeenCalled();
    expect(mockSourceRepository.deleteMany).not.toHaveBeenCalled();
  });
});
