import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';

// Mock the Transactional decorator
jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () => (_target: unknown, _prop: string, descriptor: PropertyDescriptor) =>
      descriptor,
  TransactionHost: class TransactionHost {},
}));

import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FailedSourcesDeletedEvent } from 'src/domain/sources/application/events/failed-sources-deleted.event';
import { DeleteSourceUseCase } from './delete-source.use-case';
import { DeleteSourceCommand } from './delete-source.command';
import { DeleteContentUseCase } from 'src/domain/rag/indexers/application/use-cases/delete-content/delete-content.use-case';
import { CleanupSourceProcessingUseCase } from 'src/domain/sources/application/use-cases/cleanup-source-processing/cleanup-source-processing.use-case';
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository';
import { TransactionHost } from '@nestjs-cls/transactional';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { TextType, FileType } from 'src/domain/sources/domain/source-type.enum';
import { FileSource } from 'src/domain/sources/domain/sources/text-source.entity';
import {
  SourceBusyError,
  UnexpectedSourceError,
} from 'src/domain/sources/application/sources.errors';

function makeProcessingSource(id: UUID): FileSource {
  return new FileSource({
    id,
    name: 'doc.pdf',
    type: TextType.FILE,
    fileType: FileType.PDF,
    status: SourceStatus.PROCESSING,
    processingStartedAt: new Date(),
  });
}

function makeReadySource(id: UUID): FileSource {
  return new FileSource({
    id,
    name: 'doc.pdf',
    type: TextType.FILE,
    fileType: FileType.PDF,
    status: SourceStatus.READY,
  });
}

describe('DeleteSourceUseCase', () => {
  let useCase: DeleteSourceUseCase;
  let mockSourceRepository: Record<string, jest.Mock>;
  let mockCleanupSourceProcessingUseCase: Record<string, jest.Mock>;
  let mockDeleteContentUseCase: Record<string, jest.Mock>;
  const mockTxHost = { isTransactionActive: jest.fn().mockReturnValue(false) };
  const mockEvents = { emitAsync: jest.fn().mockResolvedValue([]) };

  const orgId = '123e4567-e89b-12d3-a456-426614174099' as UUID;

  beforeAll(async () => {
    mockSourceRepository = {
      lockForDeletion: jest.fn().mockResolvedValue(true),
      findById: jest.fn().mockResolvedValue(null),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    mockCleanupSourceProcessingUseCase = {
      execute: jest.fn().mockResolvedValue(undefined),
    };
    mockDeleteContentUseCase = {
      execute: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteSourceUseCase,
        { provide: SourceRepository, useValue: mockSourceRepository },
        {
          provide: CleanupSourceProcessingUseCase,
          useValue: mockCleanupSourceProcessingUseCase,
        },
        { provide: TransactionHost, useValue: mockTxHost },
        { provide: DeleteContentUseCase, useValue: mockDeleteContentUseCase },
        { provide: EventEmitter2, useValue: mockEvents },
      ],
    }).compile();

    useCase = module.get<DeleteSourceUseCase>(DeleteSourceUseCase);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockSourceRepository.lockForDeletion.mockResolvedValue(true);
    mockSourceRepository.findById.mockResolvedValue(null);
    mockSourceRepository.delete.mockResolvedValue(undefined);
    mockCleanupSourceProcessingUseCase.execute.mockResolvedValue(undefined);
    mockDeleteContentUseCase.execute.mockResolvedValue(undefined);
    mockTxHost.isTransactionActive.mockReturnValue(false);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  it('should clean up a processing source using its explicit org', async () => {
    const sourceId = randomUUID();
    mockSourceRepository.findById.mockResolvedValue(
      makeProcessingSource(sourceId),
    );

    await useCase.execute(new DeleteSourceCommand(sourceId, orgId));

    expect(mockCleanupSourceProcessingUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ sourceIds: [sourceId], orgId }),
    );
  });

  it('should not clean up ready sources', async () => {
    const sourceId = randomUUID();
    mockSourceRepository.findById.mockResolvedValue(makeReadySource(sourceId));

    await useCase.execute(new DeleteSourceCommand(sourceId, orgId));

    expect(mockCleanupSourceProcessingUseCase.execute).not.toHaveBeenCalled();
  });

  it('tells listeners when the removed source had failed, and only then', async () => {
    const failedId = randomUUID();
    mockSourceRepository.findById.mockResolvedValueOnce(
      new FileSource({
        id: failedId,
        name: 'doc.pdf',
        type: TextType.FILE,
        fileType: FileType.PDF,
        status: SourceStatus.FAILED,
      }),
    );
    await useCase.execute(new DeleteSourceCommand(failedId, orgId));
    mockSourceRepository.findById.mockResolvedValueOnce(
      makeReadySource(randomUUID()),
    );
    await useCase.execute(new DeleteSourceCommand(randomUUID(), orgId));

    expect(mockEvents.emitAsync.mock.calls).toEqual([
      [
        FailedSourcesDeletedEvent.EVENT_NAME,
        new FailedSourcesDeletedEvent([failedId]),
      ],
    ]);
  });

  it('should wrap repository errors into UnexpectedSourceError', async () => {
    const sourceId = randomUUID();
    mockSourceRepository.delete.mockRejectedValue(
      new Error('Repository error'),
    );

    await expect(
      useCase.execute(new DeleteSourceCommand(sourceId, orgId)),
    ).rejects.toBeInstanceOf(UnexpectedSourceError);

    expect(mockSourceRepository.delete).toHaveBeenCalledWith(sourceId);
  });

  it('reports a source held by another transaction as busy instead of an unexpected error', async () => {
    const sourceId = randomUUID();
    mockSourceRepository.lockForDeletion.mockRejectedValue(
      new SourceBusyError(sourceId),
    );

    await expect(
      useCase.execute(new DeleteSourceCommand(sourceId, orgId)),
    ).rejects.toBeInstanceOf(SourceBusyError);

    expect(mockDeleteContentUseCase.execute).not.toHaveBeenCalled();
    expect(mockSourceRepository.delete).not.toHaveBeenCalled();
  });

  it('releases the uploaded original after the row is deleted', async () => {
    const sourceId = randomUUID();
    const storageKey = `${orgId}/uploads/session/doc.pdf`;
    const source = makeReadySource(sourceId);
    source.storageKey = storageKey;
    mockSourceRepository.findById.mockResolvedValue(source);

    await useCase.execute(new DeleteSourceCommand(sourceId, orgId));

    expect(mockSourceRepository.delete).toHaveBeenCalledWith(sourceId);
    expect(mockCleanupSourceProcessingUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceIds: [],
        orgId,
        storageKeys: [storageKey],
      }),
    );
    const deleteOrder = mockSourceRepository.delete.mock.invocationCallOrder[0];
    const releaseOrder =
      mockCleanupSourceProcessingUseCase.execute.mock.invocationCallOrder[0];
    expect(releaseOrder).toBeGreaterThan(deleteOrder);
  });

  it('leaves the original to the sweep when a caller holds the transaction', async () => {
    const sourceId = randomUUID();
    const source = makeReadySource(sourceId);
    source.storageKey = `${orgId}/uploads/session/doc.pdf`;
    mockSourceRepository.findById.mockResolvedValue(source);
    mockTxHost.isTransactionActive.mockReturnValue(true);

    await useCase.execute(new DeleteSourceCommand(sourceId, orgId));

    expect(mockSourceRepository.delete).toHaveBeenCalledWith(sourceId);
    expect(mockCleanupSourceProcessingUseCase.execute).not.toHaveBeenCalled();
  });

  it('keeps the original when deleting the row fails', async () => {
    const sourceId = randomUUID();
    const source = makeReadySource(sourceId);
    source.storageKey = `${orgId}/uploads/session/doc.pdf`;
    mockSourceRepository.findById.mockResolvedValue(source);
    mockSourceRepository.delete.mockRejectedValue(
      new Error('Repository error'),
    );

    await expect(
      useCase.execute(new DeleteSourceCommand(sourceId, orgId)),
    ).rejects.toBeInstanceOf(UnexpectedSourceError);

    expect(mockCleanupSourceProcessingUseCase.execute).not.toHaveBeenCalled();
  });
});
