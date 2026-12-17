import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import type { UUID } from 'crypto';
import { StartDocumentProcessingUseCase } from './start-document-processing.use-case';
import { StartDocumentProcessingCommand } from './start-document-processing.command';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';
import { CreateProcessingSourceUseCase } from 'src/domain/sources/application/use-cases/create-processing-source/create-processing-source.use-case';
import { MarkSourceFailedUseCase } from 'src/domain/sources/application/use-cases/mark-source-failed/mark-source-failed.use-case';
import { EnqueueDocumentProcessingUseCase } from 'src/domain/sources/application/use-cases/enqueue-document-processing/enqueue-document-processing.use-case';
import { UploadOrgObjectUseCase } from 'src/domain/storage/application/use-cases/upload-org-object/upload-org-object.use-case';
import { DeleteObjectUseCase } from 'src/domain/storage/application/use-cases/delete-object/delete-object.use-case';
import { EmbeddingReadinessService } from 'src/domain/sources/application/services/embedding-readiness.service';
import { EmbeddingsProviderNotFoundError } from 'src/domain/rag/embeddings/application/embeddings.errors';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { PreflightCheckUseCase } from 'src/domain/retrievers/file-retrievers/application/use-cases/preflight-check/preflight-check.use-case';
import { TooManyPagesError } from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import { ContextService } from 'src/common/context/services/context.service';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { FileSource } from 'src/domain/sources/domain/sources/text-source.entity';
import { FileType, TextType } from 'src/domain/sources/domain/source-type.enum';
import { SourceProcessingErrorCode } from 'src/domain/sources/domain/source-processing-error-code.enum';
import {
  StorageUnavailableError,
  UploadFailedError,
} from 'src/domain/storage/application/storage.errors';
import { FairUseLimitReachedError } from 'src/iam/quotas/application/quotas.errors';
import type { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { CheckFairUseUseCase } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.use-case';

describe('StartDocumentProcessingUseCase', () => {
  let useCase: StartDocumentProcessingUseCase;
  let mockCreateProcessingSourceUseCase: jest.Mocked<CreateProcessingSourceUseCase>;
  let mockMarkSourceFailedUseCase: jest.Mocked<MarkSourceFailedUseCase>;
  let mockUploadObjectUseCase: jest.Mocked<UploadOrgObjectUseCase>;
  let mockDeleteObjectUseCase: jest.Mocked<DeleteObjectUseCase>;
  let mockEnqueueDocumentProcessingUseCase: jest.Mocked<EnqueueDocumentProcessingUseCase>;
  let mockEmbeddingReadiness: jest.Mocked<EmbeddingReadinessService>;
  let mockPreflightCheckUseCase: jest.Mocked<PreflightCheckUseCase>;
  let mockContextService: jest.Mocked<ContextService>;
  let mockCheckFairUse: { execute: jest.Mock };

  const userId = '11111111-1111-1111-1111-111111111111' as UUID;
  const orgId = '22222222-2222-2222-2222-222222222222' as UUID;

  function buildProcessingSource(
    overrides: Partial<{ name: string }> = {},
  ): FileSource {
    return new FileSource({
      fileType: FileType.PDF,
      name: overrides.name ?? 'Protokoll.pdf',
      type: TextType.FILE,
      status: SourceStatus.PROCESSING,
      processingStartedAt: new Date(),
    });
  }

  beforeEach(async () => {
    mockCreateProcessingSourceUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<CreateProcessingSourceUseCase>;

    mockMarkSourceFailedUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<MarkSourceFailedUseCase>;

    mockUploadObjectUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<UploadOrgObjectUseCase>;

    mockDeleteObjectUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<DeleteObjectUseCase>;

    mockEnqueueDocumentProcessingUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<EnqueueDocumentProcessingUseCase>;

    mockEmbeddingReadiness = {
      assertOrgCanEmbed: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<EmbeddingReadinessService>;

    mockPreflightCheckUseCase = {
      execute: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<PreflightCheckUseCase>;

    mockCheckFairUse = { execute: jest.fn().mockResolvedValue(undefined) };

    mockContextService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'orgId') return orgId;
        if (key === 'userId') return userId;
        return undefined;
      }),
    } as unknown as jest.Mocked<ContextService>;

    mockCreateProcessingSourceUseCase.execute.mockImplementation(async (cmd) =>
      buildProcessingSource({ name: cmd.fileName }),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StartDocumentProcessingUseCase,
        {
          provide: CreateProcessingSourceUseCase,
          useValue: mockCreateProcessingSourceUseCase,
        },
        {
          provide: MarkSourceFailedUseCase,
          useValue: mockMarkSourceFailedUseCase,
        },
        { provide: UploadOrgObjectUseCase, useValue: mockUploadObjectUseCase },
        { provide: DeleteObjectUseCase, useValue: mockDeleteObjectUseCase },
        {
          provide: EnqueueDocumentProcessingUseCase,
          useValue: mockEnqueueDocumentProcessingUseCase,
        },
        {
          provide: EmbeddingReadinessService,
          useValue: mockEmbeddingReadiness,
        },
        {
          provide: PreflightCheckUseCase,
          useValue: mockPreflightCheckUseCase,
        },
        { provide: ContextService, useValue: mockContextService },
        { provide: CheckFairUseUseCase, useValue: mockCheckFairUse },
      ],
    }).compile();

    useCase = module.get(StartDocumentProcessingUseCase);
  });

  it('should create a PROCESSING source, upload to MinIO, and enqueue job', async () => {
    const command = new StartDocumentProcessingCommand({
      fileData: Buffer.from('fake pdf content'),
      fileName: 'Protokoll_März_2025.pdf',
      fileType: 'application/pdf',
      priority: OcrPriority.INTERACTIVE,
    });

    const result = await useCase.execute(command);

    // Source created with PROCESSING status
    expect(result.status).toBe(SourceStatus.PROCESSING);
    expect(result.name).toBe('Protokoll_März_2025.pdf');

    // Source created via use case
    expect(mockCreateProcessingSourceUseCase.execute).toHaveBeenCalledTimes(1);

    // File uploaded to MinIO with correct path
    expect(mockUploadObjectUseCase.execute).toHaveBeenCalledTimes(1);
    const uploadCall = mockUploadObjectUseCase.execute.mock.calls[0][0];
    expect(uploadCall.orgId).toBe(orgId);
    expect(uploadCall.objectName).toContain(`${orgId}/processing/`);
    expect(uploadCall.objectName).toContain('Protokoll_M_rz_2025.pdf');

    // Job enqueued with correct params
    expect(mockEnqueueDocumentProcessingUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceId: result.id,
        orgId,
        userId,
        fileName: 'Protokoll_März_2025.pdf',
        fileType: 'application/pdf',
        priority: OcrPriority.INTERACTIVE,
      }),
    );
  });

  it('should mark source as FAILED when MinIO upload fails', async () => {
    mockUploadObjectUseCase.execute.mockRejectedValue(new UploadFailedError());

    const command = new StartDocumentProcessingCommand({
      fileData: Buffer.from('fake pdf content'),
      fileName: 'Protokoll.pdf',
      fileType: 'application/pdf',
      priority: OcrPriority.INTERACTIVE,
    });

    await expect(useCase.execute(command)).rejects.toThrow();

    // Source should be marked as FAILED
    expect(mockMarkSourceFailedUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        errorMessage: 'Failed to upload file to storage',
        errorCode: SourceProcessingErrorCode.PROCESSING_FAILED,
      }),
    );

    // MinIO file should NOT be cleaned up (upload failed, nothing to clean)
    expect(mockDeleteObjectUseCase.execute).not.toHaveBeenCalled();
  });

  it('marks the source unavailable, not failed, when object storage is down', async () => {
    const storageOutage = new StorageUnavailableError({
      diagnostics: { upstreamCode: 'ECONNREFUSED' },
    });
    mockUploadObjectUseCase.execute.mockRejectedValue(storageOutage);

    await expect(
      useCase.execute(
        new StartDocumentProcessingCommand({
          fileData: Buffer.from('fake pdf content'),
          fileName: 'Protokoll.pdf',
          fileType: 'application/pdf',
          priority: OcrPriority.INTERACTIVE,
        }),
      ),
    ).rejects.toBe(storageOutage);

    expect(mockMarkSourceFailedUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        errorCode: SourceProcessingErrorCode.PROCESSING_UNAVAILABLE,
      }),
    );
  });

  it('should mark source as FAILED and clean up MinIO when enqueue fails', async () => {
    mockEnqueueDocumentProcessingUseCase.execute.mockRejectedValue(
      new Error('Redis connection refused'),
    );

    const command = new StartDocumentProcessingCommand({
      fileData: Buffer.from('fake pdf content'),
      fileName: 'Protokoll.pdf',
      fileType: 'application/pdf',
      priority: OcrPriority.INTERACTIVE,
    });

    await expect(useCase.execute(command)).rejects.toThrow();

    // Source should be marked as FAILED
    expect(mockMarkSourceFailedUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        errorMessage: 'Failed to enqueue processing job',
      }),
    );

    // MinIO file should be cleaned up
    expect(mockDeleteObjectUseCase.execute).toHaveBeenCalledTimes(1);
  });

  it('refuses a user at a fair-use window before creating a source or storing the file, even with a free embedding model', async () => {
    const refusal = new FairUseLimitReachedError({
      availableAt: '2026-12-17T14:30:00.000Z',
      window: 'short',
    });
    // Like the policy for a user above a window: free work passes, work
    // without a price of its own does not.
    mockCheckFairUse.execute.mockImplementation(
      ({ principal, pricing }: CheckFairUseQuery) =>
        principal.userId === userId && (!pricing || pricing.isPaid)
          ? Promise.reject(refusal)
          : Promise.resolve(),
    );

    await expect(
      useCase.execute(
        new StartDocumentProcessingCommand({
          fileData: Buffer.from('fake pdf content'),
          fileName: 'Protokoll.pdf',
          fileType: 'application/pdf',
          priority: OcrPriority.INTERACTIVE,
        }),
      ),
    ).rejects.toBe(refusal);
    expect(mockCreateProcessingSourceUseCase.execute).not.toHaveBeenCalled();
    expect(mockUploadObjectUseCase.execute).not.toHaveBeenCalled();
    expect(mockEnqueueDocumentProcessingUseCase.execute).not.toHaveBeenCalled();
  });

  it('should reject before creating a source when the preflight check fails', async () => {
    mockPreflightCheckUseCase.execute.mockRejectedValue(
      new TooManyPagesError({ pageCount: 1486, maxPages: 1000 }),
    );

    const command = new StartDocumentProcessingCommand({
      fileData: Buffer.from('fake pdf content'),
      fileName: 'Haushaltsplan.pdf',
      fileType: 'application/pdf',
      priority: OcrPriority.INTERACTIVE,
    });

    await expect(useCase.execute(command)).rejects.toThrow(TooManyPagesError);

    expect(mockCreateProcessingSourceUseCase.execute).not.toHaveBeenCalled();
    expect(mockUploadObjectUseCase.execute).not.toHaveBeenCalled();
    expect(mockEnqueueDocumentProcessingUseCase.execute).not.toHaveBeenCalled();
  });

  it('should reject before creating a source when the org cannot embed', async () => {
    mockEmbeddingReadiness.assertOrgCanEmbed.mockRejectedValue(
      new EmbeddingsProviderNotFoundError(ModelProvider.ANTHROPIC),
    );

    const command = new StartDocumentProcessingCommand({
      fileData: Buffer.from('fake pdf content'),
      fileName: 'Protokoll.pdf',
      fileType: 'application/pdf',
      priority: OcrPriority.INTERACTIVE,
    });

    await expect(useCase.execute(command)).rejects.toThrow(
      EmbeddingsProviderNotFoundError,
    );

    // Nothing was created, uploaded, or enqueued
    expect(mockCreateProcessingSourceUseCase.execute).not.toHaveBeenCalled();
    expect(mockUploadObjectUseCase.execute).not.toHaveBeenCalled();
    expect(mockEnqueueDocumentProcessingUseCase.execute).not.toHaveBeenCalled();
  });

  it('should throw when orgId is missing from context', async () => {
    mockContextService.get.mockReturnValue(undefined);

    const command = new StartDocumentProcessingCommand({
      fileData: Buffer.from('fake pdf content'),
      fileName: 'Protokoll.pdf',
      fileType: 'application/pdf',
      priority: OcrPriority.INTERACTIVE,
    });

    await expect(useCase.execute(command)).rejects.toThrow();

    // No source should be created
    expect(mockCreateProcessingSourceUseCase.execute).not.toHaveBeenCalled();
  });

  it('should throw when userId is missing from context', async () => {
    mockContextService.get.mockImplementation((key?: string | symbol) => {
      if (key === 'orgId') return orgId;
      return undefined;
    });

    const command = new StartDocumentProcessingCommand({
      fileData: Buffer.from('fake pdf content'),
      fileName: 'Protokoll.pdf',
      fileType: 'application/pdf',
      priority: OcrPriority.INTERACTIVE,
    });

    await expect(useCase.execute(command)).rejects.toThrow();

    // No source should be created
    expect(mockCreateProcessingSourceUseCase.execute).not.toHaveBeenCalled();
  });
});
