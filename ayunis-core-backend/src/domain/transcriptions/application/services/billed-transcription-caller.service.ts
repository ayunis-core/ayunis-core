import { Injectable } from '@nestjs/common';
import type {
  SegmentTranscription,
  TranscriptionUsage,
} from 'src/domain/transcriptions/application/ports/transcription.port';
import { TranscriptionFailedError } from 'src/domain/transcriptions/application/transcription.errors';
import type { RecordingTranscript } from 'src/domain/transcriptions/domain/recording-transcript';
import type { UsageBilling } from 'src/domain/usage/application/models/usage-billing';
import { CollectUsageAsyncService } from 'src/domain/usage/application/services/collect-usage-async.service';
import { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import { AudioConsumption } from 'src/domain/usage/domain/consumptions/audio-consumption';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { GetConsumptionPricesUseCase } from 'src/iam/platform-config/application/use-cases/get-consumption-prices/get-consumption-prices.use-case';
import { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';

/**
 * One transcription provider call, billed at the current platform price:
 * admitted against the org budget and the attributed user's or API key's
 * credit limits, then recorded as audio consumption before its result is
 * handed out (and saved for a retry, which then is not billed again).
 */
@Injectable()
export class BilledTranscriptionCaller {
  constructor(
    private readonly getPrices: GetConsumptionPricesUseCase,
    private readonly admission: InferenceAdmissionGuard,
    private readonly collectUsage: CollectUsageAsyncService,
  ) {}

  /** Without `billing` the call is made unbilled and unadmitted. */
  async call(
    billing: UsageBilling | undefined,
    transcribe: () => Promise<SegmentTranscription>,
  ): Promise<RecordingTranscript> {
    if (!billing) return (await transcribe()).transcript;
    const { transcriptionEurPerMinute: price } = await this.getPrices.execute();
    await this.admission.ensurePricedCallAllowed(
      billing.organizationId,
      billing.attribution,
      price,
    );
    const { transcript, usage } = await transcribe();
    await this.record(billing, price, usage);
    return transcript;
  }

  // Same contract as the recording model caller: a paid call that reports no
  // usage, or whose usage cannot be persisted, must not hand out its result,
  // or the budget its admission checked is never charged.
  private async record(
    billing: UsageBilling,
    price: number | null,
    usage: TranscriptionUsage,
  ): Promise<void> {
    if (usage.seconds === null) {
      if (price !== null && price > 0)
        throw new TranscriptionFailedError(
          'Paid transcription call reported no audio seconds',
        );
      return;
    }
    await this.collectUsage.collectCritical(
      new CollectUsageCommand({
        organizationId: billing.organizationId,
        attribution: billing.attribution,
        category: billing.category,
        consumption: new AudioConsumption({
          providerModel: new ProviderModel(usage.provider, usage.modelName),
          seconds: usage.seconds,
          eurPerMinute: price,
        }),
      }),
    );
  }
}
