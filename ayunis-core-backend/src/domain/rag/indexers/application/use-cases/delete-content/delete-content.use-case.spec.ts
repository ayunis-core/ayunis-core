import { Logger } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { DeleteContentUseCase } from './delete-content.use-case';
import { DeleteContentCommand } from './delete-content.command';
import { IndexRegistry } from 'src/domain/rag/indexers/application/services/indexer.registry';
import { UnexpectedIndexError } from 'src/domain/rag/indexers/application/indexer.errors';
import type { IndexerPort } from 'src/domain/rag/indexers/application/ports/indexer.port';
import { IndexType } from 'src/domain/rag/indexers/domain/value-objects/index-type.enum';
import type { UUID } from 'crypto';

describe('DeleteContentUseCase', () => {
  let useCase: DeleteContentUseCase;
  let mockIndexer: jest.Mocked<IndexerPort>;

  const documentId = '22222222-2222-2222-2222-222222222222' as UUID;
  const chunkId = '44444444-4444-4444-4444-444444444444' as UUID;

  beforeEach(async () => {
    mockIndexer = {
      searchMulti: jest.fn(),
      ingestBulk: jest.fn(),
      prepareEmbeddings: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    };

    const mockRegistry = {
      get: jest.fn().mockReturnValue(mockIndexer),
      register: jest.fn(),
      getAll: jest.fn().mockReturnValue([mockIndexer]),
    } as unknown as jest.Mocked<IndexRegistry>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteContentUseCase,
        { provide: IndexRegistry, useValue: mockRegistry },
      ],
    }).compile();

    useCase = module.get(DeleteContentUseCase);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('wraps and logs a rejected delete of a single index type', async () => {
    const loggerError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const cause = new Error('connection to vector store lost');
    mockIndexer.delete.mockRejectedValue(cause);

    await expect(
      useCase.execute(
        new DeleteContentCommand({
          documentId,
          type: IndexType.PARENT_CHILD,
          chunkIds: [chunkId],
        }),
      ),
    ).rejects.toThrow(UnexpectedIndexError);
    expect(loggerError).toHaveBeenCalledWith(
      { err: cause },
      expect.any(String),
    );
  });
});
