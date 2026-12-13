import { Injectable, Logger } from '@nestjs/common';
import { EmbeddingsProcessingError } from 'src/domain/rag/embeddings/application/embeddings.errors';
import type {
  EmbeddingMeter,
  MeteredEmbeddingModel,
} from 'src/domain/rag/indexers/application/models/embedding-meter.model';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RecordPaidCallCommand } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.command';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';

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
 * input token cost of the embedding model: admitted before each embedding
 * request, summed over the attempt and recorded once per model. A retry
 * embeds anew and bills only its own calls.
 */
@Injectable()
export class ProcessingEmbeddingBilling {
  private readonly logger = new Logger(ProcessingEmbeddingBilling.name);

  constructor(
    private readonly admitPaidCall: AdmitPaidCallUseCase,
    private readonly recordPaidCall: RecordPaidCallUseCase,
  ) {}

  /** Without `billing` the attempt's embedding is unbilled and gets no meter. */
  start(billing: Billing | undefined): ProcessingEmbeddingMeter | undefined {
    if (!billing) return undefined;
    return new AttemptEmbeddingMeter(
      billing,
      this.admitPaidCall,
      this.recordPaidCall,
      this.logger,
    );
  }
}

class AttemptEmbeddingMeter implements ProcessingEmbeddingMeter {
  private readonly tokensByModel = new Map<
    string,
    { model: MeteredEmbeddingModel; inputTokens: number }
  >();

  constructor(
    private readonly billing: Billing,
    private readonly admitPaidCall: AdmitPaidCallUseCase,
    private readonly recordPaidCall: RecordPaidCallUseCase,
    private readonly logger: Logger,
  ) {}

  async admit(model: MeteredEmbeddingModel): Promise<void> {
    await this.admitPaidCall.execute(
      new AdmitPaidCallCommand(this.billing, TokenPricing.inputOnly(model)),
    );
  }

  // Checked per request, unlike recording, which happens once per attempt:
  // a paid call that reports no tokens must not hand out its vectors.
  count(model: MeteredEmbeddingModel, inputTokens: number | null): void {
    if (inputTokens === null) {
      if (!TokenPricing.inputOnly(model).isPaid) return;
      throw noInputTokensError(model);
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
      await this.recordPaidCall.execute(
        new RecordPaidCallCommand({
          billing: this.billing,
          pricing: TokenPricing.inputOnly(model),
          quantities: { inputTokens, outputTokens: 0 },
          missingUsage: () => noInputTokensError(model),
        }),
      );
    }
  }

  async recordRemaining(): Promise<void> {
    try {
      await this.record();
    } catch (error) {
      this.logger.error(
        { err: error as Error, organizationId: this.billing.organizationId },
        'Could not record the embedding usage of a processing attempt',
      );
    }
  }
}

function noInputTokensError(
  model: MeteredEmbeddingModel,
): EmbeddingsProcessingError {
  return new EmbeddingsProcessingError(
    'Paid embedding call reported no input tokens',
    { provider: model.provider, model: model.name },
  );
}
