jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (_target: unknown, _propertyName: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

import type { UUID } from 'crypto';
import { PermittedEmbeddingModelNotFoundForOrgError } from 'src/domain/models/application/models.errors';
import { EmbeddingPriority } from 'src/domain/rag/embeddings/domain/embedding-priority.enum';
import type { DeleteContentUseCase } from 'src/domain/rag/indexers/application/use-cases/delete-content/delete-content.use-case';
import type { IngestBulkContentUseCase } from 'src/domain/rag/indexers/application/use-cases/ingest-bulk-content/ingest-bulk-content.use-case';
import type { PrepareContentEmbeddingsUseCase } from 'src/domain/rag/indexers/application/use-cases/prepare-content-embeddings/prepare-content-embeddings.use-case';
import { createMockSourceReindexRepository } from 'src/domain/sources/application/testing/source.fixtures';
import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { EmbeddingMeter } from 'src/domain/rag/indexers/application/models/embedding-meter';
import type { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import { TokenConsumption } from 'src/domain/usage/domain/consumptions/token-consumption';
import { OrganizationAttribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';
import { ProcessingEmbeddingBilling } from './processing-embedding-billing.service';
import type { SourceReindexScheduler } from './source-reindex-scheduler.service';
import { SourceReindexer } from './source-reindexer.service';

const SOURCE_ID = '11111111-1111-1111-1111-111111111111' as UUID;
const ORG_ID = '22222222-2222-2222-2222-222222222222' as UUID;
const NEW_MODEL_ID = '33333333-3333-3333-3333-333333333333' as UUID;
const MISTRAL_EMBED = {
  provider: ModelProvider.MISTRAL,
  name: 'mistral-embed',
  inputTokenCost: 0.1,
  outputTokenCost: 0,
};

/** Embeds like the indexers: admitted first, then counted. */
function embedding(inputTokens: number) {
  return async ({ meter }: { meter?: EmbeddingMeter }) => {
    await meter?.admit(MISTRAL_EMBED);
    meter?.count(MISTRAL_EMBED, inputTokens);
  };
}

describe('SourceReindexer', () => {
  const transcript = new TextSourceContentChunk({
    content: 'Sprecher 1: Wir beschließen den Haushalt.',
    meta: {},
  });
  const summary = new TextSourceContentChunk({
    content: '## Beschlüsse',
    meta: { kind: 'summary' },
  });

  function setup() {
    const repository = createMockSourceReindexRepository();
    repository.findContentChunks.mockResolvedValue([transcript]);
    const prepare = { execute: jest.fn().mockResolvedValue(undefined) };
    const deleteContent = { execute: jest.fn().mockResolvedValue(undefined) };
    const ingest = { execute: jest.fn().mockResolvedValue(NEW_MODEL_ID) };
    const scheduler = {
      reindexIfModelChanged: jest.fn().mockResolvedValue(undefined),
    };
    const credits = { exhausted: false };
    const collectUsage = {
      execute: jest.fn<Promise<void>, [CollectUsageCommand]>(() =>
        Promise.resolve(),
      ),
    };
    const paidCalls = new PaidCallBilling(
      {
        ensureCreditsAvailable: () =>
          credits.exhausted
            ? Promise.reject(new CreditBudgetExceededError())
            : Promise.resolve(),
      } as never,
      collectUsage as never,
    );
    const embeddingBilling = new ProcessingEmbeddingBilling(
      new AdmitPaidCallUseCase(paidCalls),
      new RecordPaidCallUseCase(paidCalls),
    );
    const reindexer = new SourceReindexer(
      repository,
      prepare as unknown as PrepareContentEmbeddingsUseCase,
      deleteContent as unknown as DeleteContentUseCase,
      ingest as unknown as IngestBulkContentUseCase,
      scheduler as unknown as SourceReindexScheduler,
      embeddingBilling,
    );
    return {
      repository,
      prepare,
      deleteContent,
      ingest,
      scheduler,
      credits,
      collectUsage,
      reindexer,
    };
  }

  it('bills each re-embedding to the organization as one document processing entry, before the source turns READY', async () => {
    const { repository, prepare, ingest, collectUsage, reindexer } = setup();
    prepare.execute.mockImplementation(embedding(1200));
    // A transcript summary added meanwhile is embedded with the rest.
    ingest.execute.mockImplementation(async (command: never) => {
      await embedding(300)(command);
      return NEW_MODEL_ID;
    });

    await reindexer.reindex(SOURCE_ID, ORG_ID);
    await reindexer.reindex(SOURCE_ID, ORG_ID);

    const entries = collectUsage.execute.mock.calls.map(([command]) => command);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      organizationId: ORG_ID,
      category: UsageCategory.DOCUMENT_PROCESSING,
    });
    expect(entries[0].attribution).toBeInstanceOf(OrganizationAttribution);
    expect(entries[0].consumption).toBeInstanceOf(TokenConsumption);
    expect(entries[0].consumption).toMatchObject({ inputTokens: 1500 });
    expect(entries[0].consumption.cost()).toBeCloseTo(0.00015);
    expect(collectUsage.execute.mock.invocationCallOrder[0]).toBeLessThan(
      repository.completeReindex.mock.invocationCallOrder[0],
    );
  });

  it('neither embeds nor bills a source while the organization credits are used up', async () => {
    const { repository, prepare, ingest, credits, collectUsage, reindexer } =
      setup();
    prepare.execute.mockImplementation(embedding(1200));
    credits.exhausted = true;

    await expect(reindexer.reindex(SOURCE_ID, ORG_ID)).rejects.toBeInstanceOf(
      CreditBudgetExceededError,
    );

    expect(ingest.execute).not.toHaveBeenCalled();
    expect(repository.completeReindex).not.toHaveBeenCalled();
    expect(collectUsage.execute).not.toHaveBeenCalled();
  });

  it('does not turn a source READY whose usage could not be recorded', async () => {
    const { repository, prepare, collectUsage, reindexer } = setup();
    prepare.execute.mockImplementation(embedding(1200));
    collectUsage.execute.mockRejectedValueOnce(
      new Error('usage table unavailable'),
    );

    await expect(reindexer.reindex(SOURCE_ID, ORG_ID)).rejects.toThrow(
      'usage table unavailable',
    );

    expect(repository.completeReindex).not.toHaveBeenCalled();
  });

  it('replaces the index with the new model, below uploads, and records that model', async () => {
    const { repository, ingest, prepare, reindexer } = setup();

    await expect(reindexer.reindex(SOURCE_ID, ORG_ID)).resolves.toBe(
      'reindexed',
    );

    expect(prepare.execute).toHaveBeenCalledWith(
      expect.objectContaining({ priority: EmbeddingPriority.REINDEXING }),
    );
    expect(ingest.execute).toHaveBeenCalledWith(
      expect.objectContaining({ priority: EmbeddingPriority.REINDEXING }),
    );
    expect(repository.completeReindex).toHaveBeenCalledWith(
      SOURCE_ID,
      NEW_MODEL_ID,
    );
  });

  it('also indexes a transcript summary added while the vectors were computed', async () => {
    const { repository, ingest, reindexer } = setup();
    repository.findContentChunks
      .mockResolvedValueOnce([transcript])
      .mockResolvedValueOnce([transcript, summary]);

    await reindexer.reindex(SOURCE_ID, ORG_ID);

    const [command] = ingest.execute.mock.calls[0] as [
      { entries: { chunkId: UUID }[] },
    ];
    expect(command.entries.map((entry) => entry.chunkId)).toEqual([
      transcript.id,
      summary.id,
    ]);
  });

  it('leaves a source deleted or settled meanwhile alone', async () => {
    const { repository, deleteContent, ingest, reindexer } = setup();
    repository.lockReindexing.mockResolvedValue(false);

    await expect(reindexer.reindex(SOURCE_ID, ORG_ID)).resolves.toBe('skipped');

    expect(deleteContent.execute).not.toHaveBeenCalled();
    expect(ingest.execute).not.toHaveBeenCalled();
  });

  it('keeps the previous index and waits for the next model when the model was removed again', async () => {
    const { repository, prepare, deleteContent, reindexer } = setup();
    prepare.execute.mockRejectedValue(
      new PermittedEmbeddingModelNotFoundForOrgError(ORG_ID),
    );

    await expect(reindexer.reindex(SOURCE_ID, ORG_ID)).resolves.toBe(
      'no_model',
    );

    expect(deleteContent.execute).not.toHaveBeenCalled();
    expect(repository.releaseReindexing).toHaveBeenCalledWith(SOURCE_ID);
  });

  it('flags the released source again when a model was permitted since it found none', async () => {
    const { repository, prepare, scheduler, reindexer } = setup();
    prepare.execute.mockRejectedValue(
      new PermittedEmbeddingModelNotFoundForOrgError(ORG_ID),
    );

    await reindexer.reindex(SOURCE_ID, ORG_ID);

    expect(
      repository.releaseReindexing.mock.invocationCallOrder[0],
    ).toBeLessThan(scheduler.reindexIfModelChanged.mock.invocationCallOrder[0]);
  });
});
