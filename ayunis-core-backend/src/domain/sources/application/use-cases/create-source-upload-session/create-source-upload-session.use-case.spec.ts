import { Appsignal } from '@appsignal/nodejs';
import type { ContextService } from 'src/common/context/services/context.service';
import type { ConfigType } from '@nestjs/config';
import type transcriptionConfig from 'src/config/transcription.config';
import { CreateSourceUploadSessionUseCase } from './create-source-upload-session.use-case';
import { CreateSourceUploadSessionCommand } from './create-source-upload-session.command';
import {
  EmptyFileDataError,
  UnsupportedFileTypeError,
} from 'src/domain/sources/application/sources.errors';
import { QuotaExceededError } from 'src/iam/quotas/application/quotas.errors';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import { UserCreditLimitExceededError } from 'src/iam/credit-limits/application/credit-limits.errors';
import type { EnsureCreditsAvailableQuery } from 'src/iam/quotas/application/use-cases/ensure-credits-available/ensure-credits-available.query';
import { PermittedEmbeddingModelNotFoundForOrgError } from 'src/domain/models/application/models.errors';
import { SourceUploadTargetType } from 'src/domain/sources/domain/upload/source-upload-target-type.enum';
import { SOURCE_UPLOAD_MULTIPART_THRESHOLD_BYTES } from 'src/domain/sources/domain/upload/source-upload.constants';
import {
  createMockSourceUploadSessionRepository,
  createOwnerContext,
  UPLOAD_ORG_ID,
  UPLOAD_TARGET_ID,
  UPLOAD_USER_ID,
} from 'src/domain/sources/application/testing/source-upload.fixtures';

jest.mock('@appsignal/nodejs', () => ({
  Appsignal: { client: { isActive: true, metrics: jest.fn() } },
}));

describe('CreateSourceUploadSessionUseCase', () => {
  const sessions = createMockSourceUploadSessionRepository();
  const assertOrgActive = { execute: jest.fn().mockResolvedValue({}) };
  const embeddingReadiness = {
    assertOrgCanEmbed: jest.fn().mockResolvedValue(undefined),
  };
  const ensureCreditsAvailable = {
    execute: jest.fn().mockResolvedValue(undefined),
  };
  const AUDIO_MAX = 200 * 1024 * 1024;
  const PDF_MAX = 100 * 1024 * 1024;
  const useCase = new CreateSourceUploadSessionUseCase(
    sessions,
    assertOrgActive as never,
    embeddingReadiness as never,
    ensureCreditsAvailable as never,
    createOwnerContext() as unknown as ContextService,
    { maxUploadBytes: AUDIO_MAX } as ConfigType<typeof transcriptionConfig>,
    { pdfMaxBytes: PDF_MAX },
  );
  const MAX = 25 * 1024 * 1024;
  const metrics = { incrementCounter: jest.fn() };
  const countedTags = () =>
    metrics.incrementCounter.mock.calls.map(([, , tags]) => tags as unknown);

  function command(
    overrides: Partial<
      ConstructorParameters<typeof CreateSourceUploadSessionCommand>[0]
    > = {},
  ) {
    return new CreateSourceUploadSessionCommand({
      targetType: SourceUploadTargetType.THREAD,
      targetId: UPLOAD_TARGET_ID,
      fileName: 'Protokoll.pdf',
      mimeType: 'application/pdf',
      fileSize: 1024,
      maxFileSizeBytes: MAX,
      ...overrides,
    });
  }

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(Appsignal.client.metrics).mockReturnValue(metrics as never);
  });

  it('reserves an org-scoped key for a single-request upload', async () => {
    const { session, partSizeBytes } = await useCase.execute(command());

    expect(session.storageKey).toBe(
      `${UPLOAD_ORG_ID}/uploads/${session.id}/Protokoll.pdf`,
    );
    expect(session.multipart).toBe(false);
    expect(session.fileType).toBe('application/pdf');
    expect(partSizeBytes).toBeGreaterThan(0);
    expect(sessions.save).toHaveBeenCalledTimes(1);
  });

  it.each(['.', '..', 'folder/.', 'folder/..', '/'])(
    'reserves a literal cleanable object key for file name %s',
    async (fileName) => {
      const { session } = await useCase.execute(command({ fileName }));
      const url = new URL('https://storage.example.org/bucket/');
      url.pathname = `/bucket/${session.storageKey}`;
      expect(decodeURIComponent(url.pathname)).toBe(
        `/bucket/${session.storageKey}`,
      );
      expect(session.storageKey.split('/').at(-1)).not.toMatch(/^\.{0,2}$/);
    },
  );

  it('marks large files for multipart transfer', async () => {
    const { session } = await useCase.execute(
      command({ fileSize: SOURCE_UPLOAD_MULTIPART_THRESHOLD_BYTES + 1 }),
    );

    expect(session.multipart).toBe(true);
    expect(session.multipartUploadId).toBeNull();
  });

  it('derives the canonical type from the file name when the browser sends none', async () => {
    const { session } = await useCase.execute(
      command({ fileName: 'notes.docx', mimeType: '' }),
    );

    expect(session.fileType).toContain('wordprocessingml');
  });

  it('rejects unsupported files before touching storage', async () => {
    await expect(
      useCase.execute(
        command({
          fileName: 'binary.exe',
          mimeType: 'application/octet-stream',
        }),
      ),
    ).rejects.toBeInstanceOf(UnsupportedFileTypeError);
    expect(sessions.save).not.toHaveBeenCalled();
  });

  it('accepts only audio for a recording, before touching storage', async () => {
    await expect(
      useCase.execute(
        command({ targetType: SourceUploadTargetType.RECORDING }),
      ),
    ).rejects.toMatchObject({
      code: 'UNSUPPORTED_FILE_TYPE',
      message: expect.stringContaining('MP3, M4A, WAV, WEBM'),
    });
    expect(sessions.save).not.toHaveBeenCalled();

    await expect(
      useCase.execute(
        command({
          targetType: SourceUploadTargetType.RECORDING,
          fileName: 'sitzung.mp3',
          mimeType: 'audio/mpeg',
        }),
      ),
    ).resolves.toMatchObject({ session: { fileType: 'audio/mpeg' } });
  });

  it('rejects files above the caller-supplied limit with FILE_TOO_LARGE', async () => {
    await expect(
      useCase.execute(
        command({
          fileName: 'Bericht.docx',
          mimeType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSize: MAX + 1,
        }),
      ),
    ).rejects.toMatchObject({
      code: 'FILE_TOO_LARGE',
      statusCode: 413,
      metadata: expect.objectContaining({ maxFileSizeBytes: MAX }),
    });
  });

  it('applies the configured PDF cap to PDFs instead of the document limit', async () => {
    await expect(
      useCase.execute(command({ fileSize: PDF_MAX })),
    ).resolves.toMatchObject({ session: { fileSize: PDF_MAX } });
    await expect(
      useCase.execute(command({ fileSize: PDF_MAX + 1 })),
    ).rejects.toMatchObject({
      code: 'FILE_TOO_LARGE',
      metadata: expect.objectContaining({ maxFileSizeBytes: PDF_MAX }),
    });
  });

  it('recognises a PDF by its name when the browser sends no type', async () => {
    await expect(
      useCase.execute(command({ mimeType: '', fileSize: MAX + 1 })),
    ).resolves.toMatchObject({ session: { fileSize: MAX + 1 } });
  });

  it('applies the configured recording cap to audio instead of the document limit', async () => {
    await expect(
      useCase.execute(
        command({
          fileName: 'sitzung.mp3',
          mimeType: 'audio/mpeg',
          fileSize: MAX + 1,
        }),
      ),
    ).resolves.toMatchObject({ session: { fileSize: MAX + 1 } });
    await expect(
      useCase.execute(
        command({
          fileName: 'sitzung.mp3',
          mimeType: 'audio/mpeg',
          fileSize: AUDIO_MAX + 1,
        }),
      ),
    ).rejects.toMatchObject({
      code: 'FILE_TOO_LARGE',
      metadata: expect.objectContaining({ maxFileSizeBytes: AUDIO_MAX }),
    });
  });

  it('rejects empty files', async () => {
    await expect(
      useCase.execute(command({ fileSize: 0 })),
    ).rejects.toBeInstanceOf(EmptyFileDataError);
  });

  it('fails fast when the org cannot embed a document', async () => {
    embeddingReadiness.assertOrgCanEmbed.mockRejectedValueOnce(
      new PermittedEmbeddingModelNotFoundForOrgError(UPLOAD_ORG_ID),
    );

    await expect(useCase.execute(command())).rejects.toBeInstanceOf(
      PermittedEmbeddingModelNotFoundForOrgError,
    );
    expect(sessions.save).not.toHaveBeenCalled();
  });

  it('does not require an embedding model for a thread table upload', async () => {
    await useCase.execute(
      command({ fileName: 'data.csv', mimeType: 'text/csv' }),
    );

    expect(embeddingReadiness.assertOrgCanEmbed).not.toHaveBeenCalled();
  });

  it('requires an embedding model for a knowledge-base table upload', async () => {
    await useCase.execute(
      command({
        targetType: SourceUploadTargetType.KNOWLEDGE_BASE,
        fileName: 'data.csv',
        mimeType: 'text/csv',
      }),
    );

    expect(embeddingReadiness.assertOrgCanEmbed).toHaveBeenCalled();
  });

  it('counts a saved session as created once by target kind and transfer mode', async () => {
    await useCase.execute(
      command({
        targetType: SourceUploadTargetType.KNOWLEDGE_BASE,
        fileSize: SOURCE_UPLOAD_MULTIPART_THRESHOLD_BYTES + 1,
      }),
    );

    expect(countedTags()).toEqual([
      { outcome: 'created', target_type: 'knowledge_base', multipart: 'true' },
    ]);
  });

  it('admits an upload only after its checks passed, so a refused file is not charged', async () => {
    const admit = jest.fn().mockResolvedValue(undefined);

    await expect(
      useCase.execute(
        command({
          targetType: SourceUploadTargetType.RECORDING,
          fileName: 'sitzung.mp3',
          mimeType: 'audio/mpeg',
          fileSize: AUDIO_MAX + 1,
          admit,
        }),
      ),
    ).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' });
    expect(admit).not.toHaveBeenCalled();
  });

  it('reserves no session when the caller refuses to admit the upload', async () => {
    const refusal = new QuotaExceededError(
      'FAIR_USE_RECORDINGS',
      5,
      3600000,
      60,
    );

    await expect(
      useCase.execute(
        command({
          targetType: SourceUploadTargetType.RECORDING,
          fileName: 'sitzung.mp3',
          mimeType: 'audio/mpeg',
          admit: () => Promise.reject(refusal),
        }),
      ),
    ).rejects.toBe(refusal);
    expect(sessions.save).not.toHaveBeenCalled();
    expect(countedTags()).toEqual([]);
  });

  it('does not count an upload that was rejected before a session existed', async () => {
    await expect(
      useCase.execute(command({ fileSize: 0 })),
    ).rejects.toBeInstanceOf(EmptyFileDataError);

    expect(countedTags()).toEqual([]);
  });

  it.each(Object.values(SourceUploadTargetType))(
    'refuses a %s upload while the credits are exhausted, without charging the fair-use quota',
    async (targetType) => {
      const refusal = new CreditBudgetExceededError({
        orgId: UPLOAD_ORG_ID,
        creditsUsed: 1000,
        monthlyCredits: 1000,
      });
      ensureCreditsAvailable.execute.mockRejectedValueOnce(refusal);
      const admit = jest.fn().mockResolvedValue(undefined);
      const audio = targetType === SourceUploadTargetType.RECORDING;

      await expect(
        useCase.execute(
          command({
            targetType,
            ...(audio
              ? { fileName: 'sitzung.mp3', mimeType: 'audio/mpeg' }
              : {}),
            admit,
          }),
        ),
      ).rejects.toBe(refusal);
      expect(admit).not.toHaveBeenCalled();
      expect(sessions.save).not.toHaveBeenCalled();
    },
  );

  it('checks the credits of the uploading user, so their exhausted limit refuses the upload', async () => {
    ensureCreditsAvailable.execute.mockImplementationOnce(
      ({ principal }: EnsureCreditsAvailableQuery) =>
        principal.userId === UPLOAD_USER_ID
          ? Promise.reject(
              new UserCreditLimitExceededError({
                userId: UPLOAD_USER_ID,
                creditsUsed: 50,
                limit: 50,
              }),
            )
          : Promise.resolve(),
    );

    await expect(useCase.execute(command())).rejects.toBeInstanceOf(
      UserCreditLimitExceededError,
    );
    expect(sessions.save).not.toHaveBeenCalled();
  });
});
