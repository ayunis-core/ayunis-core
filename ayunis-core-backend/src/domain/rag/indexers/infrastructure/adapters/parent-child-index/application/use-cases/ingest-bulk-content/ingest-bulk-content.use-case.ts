import { Injectable, Logger } from '@nestjs/common';
import { ParentChildIndexerRepositoryPort } from 'src/domain/rag/indexers/infrastructure/adapters/parent-child-index/application/ports/parent-child-indexer-repository.port';
import { ParentChunk } from 'src/domain/rag/indexers/infrastructure/adapters/parent-child-index/domain/parent-chunk.entity';
import { ChildChunkEmbedder } from 'src/domain/rag/indexers/infrastructure/adapters/parent-child-index/application/services/child-chunk-embedder.service';
import { ChildChunk } from 'src/domain/rag/indexers/infrastructure/adapters/parent-child-index/domain/child-chunk.entity';
import { GetPermittedEmbeddingModelUseCase } from 'src/domain/models/application/use-cases/get-permitted-embedding-model/get-permitted-embedding-model.use-case';
import { GetPermittedEmbeddingModelQuery } from 'src/domain/models/application/use-cases/get-permitted-embedding-model/get-permitted-embedding-model.query';
import { singleBillMeter } from 'src/domain/rag/indexers/infrastructure/adapters/parent-child-index/application/util/single-bill-meter.helper';
import type { EmbeddingMeter } from 'src/domain/rag/indexers/application/models/embedding-meter.model';
import {
  IngestBulkContentCommand,
  type IngestBulkEntry,
} from './ingest-bulk-content.command';
import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { EmbeddingModel } from 'src/domain/rag/embeddings/domain/embedding-model.entity';

// The vectors of a whole document do not fit in memory: one of 20,558 chunks
// held about 1.2 GB until its last row was written (AYC-2088). A slice still
// fills the embeddings throttle twice over (16 batches of 64 texts).
const MAX_CHILD_TEXTS_PER_SLICE = 2048;

/**
 * Embeds and saves the entries slice by slice. A failure leaves the slices
 * saved before it: callers either ingest inside a transaction, or keep the
 * document out of search until ingestion succeeded and delete its entries
 * before ingesting it again. Billing stays all or nothing.
 */
@Injectable()
export class IngestBulkContentUseCase {
  private readonly logger = new Logger(IngestBulkContentUseCase.name);

  constructor(
    private readonly parentChildIndexerRepository: ParentChildIndexerRepositoryPort,
    private readonly embedder: ChildChunkEmbedder,
    private readonly getPermittedEmbeddingModelUseCase: GetPermittedEmbeddingModelUseCase,
  ) {}

  /** Returns the catalog ID of the embedding model the entries are indexed with. */
  async execute(command: IngestBulkContentCommand): Promise<UUID> {
    this.logger.debug(
      { entryCount: command.entries.length, orgId: command.orgId },
      'Bulk ingesting entries',
    );

    // Resolved once for all entries, and also without any, so an empty document
    // records a model as well.
    const permittedModel = await this.getPermittedEmbeddingModelUseCase.execute(
      new GetPermittedEmbeddingModelQuery({ orgId: command.orgId }),
    );
    if (command.entries.length === 0) return permittedModel.model.id;

    const meter = command.meter && singleBillMeter(command.meter);
    let childTextCount = 0;
    for (const slice of this.slices(command.entries)) {
      await this.ingestSlice(slice, permittedModel.model, command, meter);
      childTextCount += countChildTexts(slice);
    }
    meter?.settle();

    this.logger.debug(
      { parentChunkCount: command.entries.length, childTextCount },
      'Bulk ingested chunks',
    );
    return permittedModel.model.id;
  }

  private async ingestSlice(
    plans: ParentPlan[],
    model: EmbeddingModel,
    command: IngestBulkContentCommand,
    meter: EmbeddingMeter | undefined,
  ): Promise<void> {
    const embeddings = await this.embedMissing(
      plans.flatMap((plan) => plan.childTexts),
      model,
      command,
      meter,
    );
    await this.parentChildIndexerRepository.saveMany(
      this.assembleParentChunks(plans, embeddings),
    );
  }

  private *slices(entries: IngestBulkEntry[]): Generator<ParentPlan[]> {
    let slice: ParentPlan[] = [];
    let childTexts = 0;
    for (const entry of entries) {
      const plan = this.buildParentPlan(entry);
      if (
        slice.length > 0 &&
        childTexts + plan.childTexts.length > MAX_CHILD_TEXTS_PER_SLICE
      ) {
        yield slice;
        slice = [];
        childTexts = 0;
      }
      slice.push(plan);
      childTexts += plan.childTexts.length;
    }
    if (slice.length > 0) yield slice;
  }

  private buildParentPlan(entry: IngestBulkEntry): ParentPlan {
    return {
      parentId: randomUUID(),
      relatedDocumentId: entry.indexEntry.relatedDocumentId,
      relatedChunkId: entry.indexEntry.relatedChunkId,
      content: entry.content,
      childTexts: this.embedder.childTexts(entry.content),
    };
  }

  // Texts whose vectors the caller computed ahead of the ingestion are not
  // sent again; the result keeps the order of the texts.
  private async embedMissing(
    texts: string[],
    model: EmbeddingModel,
    command: IngestBulkContentCommand,
    meter: EmbeddingMeter | undefined,
  ): Promise<number[][]> {
    const known = command.precomputedEmbeddings?.matchesModel(model)
      ? command.precomputedEmbeddings.vectorsByText
      : undefined;
    const missing = texts.filter((text) => !known?.has(text));
    const embedded = await this.embedder.embed(
      missing,
      model,
      command.orgId,
      command.priority,
      meter,
    );
    let next = 0;
    return texts.map((text) => known?.get(text) ?? embedded[next++]);
  }

  private assembleParentChunks(
    plans: ParentPlan[],
    allEmbeddings: number[][],
  ): ParentChunk[] {
    let embeddingOffset = 0;
    return plans.map((plan) => {
      const childChunks = plan.childTexts.map(() => {
        const chunk = new ChildChunk({
          embedding: allEmbeddings[embeddingOffset],
          parentId: plan.parentId,
        });
        embeddingOffset++;
        return chunk;
      });
      return new ParentChunk({
        id: plan.parentId,
        relatedDocumentId: plan.relatedDocumentId,
        relatedChunkId: plan.relatedChunkId,
        content: plan.content,
        children: childChunks,
      });
    });
  }
}

interface ParentPlan {
  parentId: UUID;
  relatedDocumentId: UUID;
  relatedChunkId: UUID;
  content: string;
  childTexts: string[];
}

function countChildTexts(plans: ParentPlan[]): number {
  return plans.reduce((sum, plan) => sum + plan.childTexts.length, 0);
}
