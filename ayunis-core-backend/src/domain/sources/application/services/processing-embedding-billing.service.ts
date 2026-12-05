import { Injectable, Logger } from '@nestjs/common';
import { EmbeddingsProcessingError } from 'src/domain/rag/embeddings/application/embeddings.errors';
import type {
  EmbeddingMeter,
  MeteredEmbeddingModel,
} from 'src/domain/rag/indexers/application/models/embedding-meter';
import type { UsageBilling } from 'src/domain/usage/application/models/usage-billing';
import { CollectUsageAsyncService } from 'src/domain/usage/application/services/collect-usage-async.service';
import { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import {
  tokenConsumptionOf,
  tokenRateOf,
} from 'src/domain/usage/application/util/token-consumption-of';
import { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';

export interface ProcessingEmbeddingMeter extends EmbeddingMeter {
  /**
   * Records the input tokens the attempt's embedding calls used so far as
   * one entry per embedding model. Awaited before the source turns READY.
   */
  record(): Promise<void>;
  /** Like `record`, for whatever an ended attempt has not recorded; never rejects. */
  recordRemaining(): Promise<void>;
}

/**
 * Bills the embeddings of one source processing attempt at the catalog
 * token cost of the embedding model, like a language model call: admitted
 * before each embedding request, summed over the attempt and recorded once.
 * A retry embeds anew and bills only its own calls.
 */
@Injectable()
export class ProcessingEmbeddingBilling {
  private readonly logger = new Logger(ProcessingEmbeddingBilling.name);

  constructor(
    private readonly admission: InferenceAdmissionGuard,
    private readonly collectUsage: CollectUsageAsyncService,
  ) {}

  /** Without `billing` the attempt's embedding is unbilled and gets no meter. */
  start(
    billing: UsageBilling | undefined,
  ): ProcessingEmbeddingMeter | undefined {
    if (!billing) return undefined;
    return new AttemptEmbeddingMeter(billing, {
      admission: this.admission,
      collectUsage: this.collectUsage,
      logger: this.logger,
    });
  }
}

interface MeterDependencies {
  admission: InferenceAdmissionGuard;
  collectUsage: CollectUsageAsyncService;
  logger: Logger;
}

class AttemptEmbeddingMeter implements ProcessingEmbeddingMeter {
  private readonly tokensByModel = new Map<
    string,
    { model: MeteredEmbeddingModel; inputTokens: number }
  >();

  constructor(
    private readonly billing: UsageBilling,
    private readonly deps: MeterDependencies,
  ) {}

  async admit(model: MeteredEmbeddingModel): Promise<void> {
    await this.deps.admission.ensurePricedCallAllowed(
      this.billing.organizationId,
      this.billing.attribution,
      inputTokenPriceOf(model),
    );
  }

  // A paid call that reports no tokens must not hand out its vectors, or the
  // budget its admission checked is never charged.
  count(model: MeteredEmbeddingModel, inputTokens: number | null): void {
    if (inputTokens === null) {
      if (isFree(model)) return;
      throw new EmbeddingsProcessingError(
        'Paid embedding call reported no input tokens',
        { provider: model.provider, model: model.name },
      );
    }
    // The model of the attempt's first call prices its entry, so a catalog
    // price change mid-attempt does not split it.
    const key = `${model.provider}:${model.name}`;
    const counted = this.tokensByModel.get(key) ?? { model, inputTokens: 0 };
    counted.inputTokens += inputTokens;
    this.tokensByModel.set(key, counted);
  }

  async record(): Promise<void> {
    const counted = [...this.tokensByModel.values()];
    // Taken out first, so a failure is not recorded a second time by the
    // failure path of the same attempt.
    this.tokensByModel.clear();
    for (const { model, inputTokens } of counted) {
      if (inputTokens === 0) continue;
      await this.deps.collectUsage.collectCritical(
        new CollectUsageCommand({
          organizationId: this.billing.organizationId,
          attribution: this.billing.attribution,
          category: this.billing.category,
          consumption: tokenConsumptionOf(model, inputTokens, 0),
        }),
      );
    }
  }

  async recordRemaining(): Promise<void> {
    try {
      await this.record();
    } catch (error) {
      this.deps.logger.error(
        { err: error as Error, organizationId: this.billing.organizationId },
        'Could not record the embedding usage of a processing attempt',
      );
    }
  }
}

// Embedding calls consume input tokens only, so only their price can make a
// call cost credits.
function inputTokenPriceOf(model: MeteredEmbeddingModel): number | null {
  return tokenRateOf(model)?.eurPerMillionInputTokens ?? null;
}

function isFree(model: MeteredEmbeddingModel): boolean {
  const price = inputTokenPriceOf(model);
  return price === null || price <= 0;
}
