import { Injectable } from '@nestjs/common';
import { FileRetrievalFailedError } from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import type {
  OcrUsage,
  PdfOcrResponse,
} from 'src/domain/retrievers/file-retrievers/application/ports/file-retriever.handler';
import type { FileRetrieverResult } from 'src/domain/retrievers/file-retrievers/domain/file-retriever-result.entity';
import type { UsageBilling } from 'src/domain/usage/application/models/usage-billing';
import { CollectUsageAsyncService } from 'src/domain/usage/application/services/collect-usage-async.service';
import { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import { PageConsumption } from 'src/domain/usage/domain/consumptions/page-consumption';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { GetConsumptionPricesUseCase } from 'src/iam/platform-config/application/use-cases/get-consumption-prices/get-consumption-prices.use-case';
import { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';

/**
 * One OCR provider call, billed at the current platform price: admitted
 * against the org budget and the attributed user's or API key's credit
 * limits, then recorded as page consumption before its result is handed out
 * (and saved for a retry, which then is not billed again).
 */
@Injectable()
export class BilledOcrCaller {
  constructor(
    private readonly getPrices: GetConsumptionPricesUseCase,
    private readonly admission: InferenceAdmissionGuard,
    private readonly collectUsage: CollectUsageAsyncService,
  ) {}

  /** Without `billing` the call is made unbilled and unadmitted. */
  async call(
    billing: UsageBilling | undefined,
    ocr: () => Promise<PdfOcrResponse>,
  ): Promise<FileRetrieverResult> {
    if (!billing) return (await ocr()).result;
    const { ocrEurPerPage: price } = await this.getPrices.execute();
    await this.admission.ensurePricedCallAllowed(
      billing.organizationId,
      billing.attribution,
      price,
    );
    const { result, usage } = await ocr();
    await this.record(billing, price, usage);
    return result;
  }

  // Same contract as transcription: a paid call that reports no pages, or
  // whose usage cannot be persisted, must not hand out its result, or the
  // budget its admission checked is never charged.
  private async record(
    billing: UsageBilling,
    price: number | null,
    usage: OcrUsage,
  ): Promise<void> {
    if (usage.pages === null) {
      if (price !== null && price > 0)
        throw new FileRetrievalFailedError('Paid OCR call reported no pages', {
          provider: usage.provider,
          model: usage.modelName,
        });
      return;
    }
    await this.collectUsage.collectCritical(
      new CollectUsageCommand({
        organizationId: billing.organizationId,
        attribution: billing.attribution,
        category: billing.category,
        consumption: new PageConsumption({
          providerModel: new ProviderModel(usage.provider, usage.modelName),
          pages: usage.pages,
          eurPerPage: price,
        }),
      }),
    );
  }
}
