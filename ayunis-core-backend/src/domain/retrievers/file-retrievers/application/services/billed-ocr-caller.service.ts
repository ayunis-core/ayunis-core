import { Injectable } from '@nestjs/common';
import { FileRetrievalFailedError } from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import type {
  OcrUsage,
  PdfOcrResponse,
} from 'src/domain/retrievers/file-retrievers/application/ports/file-retriever.handler';
import type { FileRetrieverResult } from 'src/domain/retrievers/file-retrievers/domain/file-retriever-result.entity';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { GetConsumptionPricesUseCase } from 'src/iam/platform-config/application/use-cases/get-consumption-prices/get-consumption-prices.use-case';
import type { Billing } from 'src/iam/quotas/application/models/billing';
import {
  PagePricing,
  type PageQuantities,
} from 'src/iam/quotas/application/models/call-pricing';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';

/**
 * One OCR provider call, billed at the current platform price per page (see
 * `PaidCallBilling`). Its usage is recorded before the result is saved for a
 * retry, which then is not billed again.
 */
@Injectable()
export class BilledOcrCaller {
  constructor(
    private readonly getPrices: GetConsumptionPricesUseCase,
    private readonly paidCalls: PaidCallBilling,
  ) {}

  /** Without `billing` the call is made unbilled and unadmitted. */
  async call(
    billing: Billing | undefined,
    ocr: () => Promise<PdfOcrResponse>,
  ): Promise<FileRetrieverResult> {
    if (!billing) return (await ocr()).result;
    const { ocrEurPerPage } = await this.getPrices.execute();
    const { result } = await this.paidCalls.call(
      billing,
      new PagePricing(ocrEurPerPage),
      ocr,
      ({ usage }) => pagesOf(usage),
      {
        missingUsage: ({ usage }) =>
          new FileRetrievalFailedError('Paid OCR call reported no pages', {
            provider: usage.provider,
            model: usage.modelName,
          }),
      },
    );
    return result;
  }
}

function pagesOf(usage: OcrUsage): PageQuantities | null {
  if (usage.pages === null) return null;
  return {
    providerModel: new ProviderModel(usage.provider, usage.modelName),
    pages: usage.pages,
  };
}
