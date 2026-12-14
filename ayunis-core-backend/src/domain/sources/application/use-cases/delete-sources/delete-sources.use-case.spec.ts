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
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository.port';
import { TransactionHost } from '@nestjs-cls/transactional';
import { DeleteContentsUseCase } from 'src/domain/rag/indexers/application/use-cases/delete-contents/delete-contents.use-case';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { TextType, FileType } from 'src/domain/sources/domain/source-type.enum';
import { FileSource } from 'src/domain/sources/domain/sources/text-source.entity';

function makeSource(id: UUID, status: SourceStatus): FileSource {
  return new FileSource({
    id,
    name: 'doc.pdf',
    type: TextType.FILE,
    fileType: FileType.PDF,
    status,
    processingStartedAt: status === SourceStatus.PROCESSING ? new Date() : null,
  });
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
    mockSourceRepository.findByIds.mockResolvedValue([]);
    mockSourceRepository.deleteMany.mockResolvedValue(undefined);
    mockCleanupSourceProcessingUseCase.execute.mockResolvedValue(undefined);
    mockTxHost.isTransactionActive.mockReturnValue(false);
  });

  it('should cancel and cleanup for processing sources in batch delete', async () => {
    const processingId = randomUUID();
    const readyId = randomUUID();

    mockSourceRepository.findByIds.mockResolvedValue([
      makeSource(processingId, SourceStatus.PROCESSING),
      makeSource(readyId, SourceStatus.READY),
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
    const source = makeSource(sourceId, SourceStatus.READY);
    source.storageKey = `${orgId}/uploads/session/doc.pdf`;
    mockSourceRepository.findByIds.mockResolvedValue([source]);
    mockTxHost.isTransactionActive.mockReturnValue(true);

    await useCase.execute(new DeleteSourcesCommand([sourceId], orgId));

    expect(mockSourceRepository.deleteMany).toHaveBeenCalledWith([sourceId]);
    expect(mockCleanupSourceProcessingUseCase.execute).not.toHaveBeenCalled();
  });

  it('should skip early when sourceIds is empty', async () => {
    await useCase.execute(new DeleteSourcesCommand([], orgId));

    expect(mockSourceRepository.findByIds).not.toHaveBeenCalled();
    expect(mockSourceRepository.deleteMany).not.toHaveBeenCalled();
  });
});
