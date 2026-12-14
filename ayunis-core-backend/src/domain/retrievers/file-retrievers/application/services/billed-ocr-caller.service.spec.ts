import type { UUID } from 'crypto';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { PdfOcrResponse } from 'src/domain/retrievers/file-retrievers/application/ports/file-retriever.handler.port';
import {
  FileRetrieverPage,
  FileRetrieverResult,
} from 'src/domain/retrievers/file-retrievers/domain/file-retriever-result.entity';
import { UsageCollectionFailedError } from 'src/domain/usage/application/usage.errors';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import type { RecordPaidCallCommand } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.command';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import { BilledOcrCaller } from './billed-ocr-caller.service';

const BILLING = {
  organizationId: '00000000-0000-0000-0000-0000000000a1' as UUID,
  attribution: Attribution.user('00000000-0000-0000-0000-0000000000b2'),
  category: UsageCategory.DOCUMENT_PROCESSING,
};
const RESULT = new FileRetrieverResult([
  new FileRetrieverPage('Haushaltssatzung 2027', 1),
]);

describe('BilledOcrCaller', () => {
  let steps: string[];
  let refusal: Error | undefined;
  let recordingFailure: Error | undefined;
  let admitted: AdmitPaidCallCommand[];
  let recorded: RecordPaidCallCommand<unknown>[];
  let caller: BilledOcrCaller;

  const ocr = async (): Promise<PdfOcrResponse> => {
    steps.push('ocr');
    return {
      result: RESULT,
      usage: {
        provider: ModelProvider.MISTRAL,
        modelName: 'mistral-ocr',
        pages: 3,
      },
    };
  };

  beforeEach(() => {
    steps = [];
    refusal = undefined;
    recordingFailure = undefined;
    admitted = [];
    recorded = [];
    caller = new BilledOcrCaller(
      {
        execute: async () => ({
          transcriptionEurPerMinute: null,
          ocrEurPerPage: 0.01,
        }),
      } as never,
      {
        execute: async (command: AdmitPaidCallCommand) => {
          steps.push('admit');
          if (refusal) throw refusal;
          admitted.push(command);
        },
      } as never,
      {
        execute: async (command: RecordPaidCallCommand<unknown>) => {
          steps.push('record');
          if (recordingFailure) throw recordingFailure;
          recorded.push(command);
        },
      } as never,
    );
  });

  it('admits the OCR call, makes it, then records the pages it billed', async () => {
    await expect(caller.call(BILLING, ocr)).resolves.toBe(RESULT);

    expect(steps).toEqual(['admit', 'ocr', 'record']);
    expect(admitted[0].billing).toBe(BILLING);
    expect(recorded[0]).toMatchObject({
      billing: BILLING,
      quantities: {
        providerModel: {
          provider: ModelProvider.MISTRAL,
          modelName: 'mistral-ocr',
        },
        pages: 3,
      },
    });
  });

  it('makes no OCR call once the admission is refused', async () => {
    refusal = new CreditBudgetExceededError();

    await expect(caller.call(BILLING, ocr)).rejects.toBe(refusal);

    expect(steps).toEqual(['admit']);
  });

  it('does not hand out the OCR result while its usage is not recorded', async () => {
    recordingFailure = new UsageCollectionFailedError(
      'usage table unavailable',
    );

    await expect(caller.call(BILLING, ocr)).rejects.toBe(recordingFailure);

    expect(steps).toEqual(['admit', 'ocr', 'record']);
  });
});
