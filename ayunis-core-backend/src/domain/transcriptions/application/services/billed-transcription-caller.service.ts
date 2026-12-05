import { Injectable } from '@nestjs/common';
import type {
  SegmentTranscription,
  TranscriptionUsage,
} from 'src/domain/transcriptions/application/ports/transcription.port';
import { TranscriptionFailedError } from 'src/domain/transcriptions/application/transcription.errors';
import type { RecordingTranscript } from 'src/domain/transcriptions/domain/recording-transcript';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { GetConsumptionPricesUseCase } from 'src/iam/platform-config/application/use-cases/get-consumption-prices/get-consumption-prices.use-case';
import type { Billing } from 'src/iam/quotas/application/models/billing';
import {
  AudioPricing,
  type AudioQuantities,
} from 'src/iam/quotas/application/models/call-pricing';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';

/**
 * One transcription provider call, billed at the current platform price per
 * audio minute (see `PaidCallBilling`). Its usage is recorded before the
 * result is saved for a retry, which then is not billed again.
 */
@Injectable()
export class BilledTranscriptionCaller {
  constructor(
    private readonly getPrices: GetConsumptionPricesUseCase,
    private readonly paidCalls: PaidCallBilling,
  ) {}

  /** Without `billing` the call is made unbilled and unadmitted. */
  async call(
    billing: Billing | undefined,
    transcribe: () => Promise<SegmentTranscription>,
  ): Promise<RecordingTranscript> {
    if (!billing) return (await transcribe()).transcript;
    const { transcriptionEurPerMinute } = await this.getPrices.execute();
    const { transcript } = await this.paidCalls.call(
      billing,
      new AudioPricing(transcriptionEurPerMinute),
      transcribe,
      ({ usage }) => audioOf(usage),
      {
        missingUsage: () =>
          new TranscriptionFailedError(
            'Paid transcription call reported no audio seconds',
          ),
      },
    );
    return transcript;
  }
}

function audioOf(usage: TranscriptionUsage): AudioQuantities | null {
  if (usage.seconds === null) return null;
  return {
    providerModel: new ProviderModel(usage.provider, usage.modelName),
    seconds: usage.seconds,
  };
}
