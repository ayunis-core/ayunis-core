import type { UUID } from 'crypto';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { EmbeddingsProcessingError } from 'src/domain/rag/embeddings/application/embeddings.errors';
import type { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import { TokenConsumption } from 'src/domain/usage/domain/consumptions/token-consumption';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import type { InferencePrincipal } from 'src/iam/quotas/application/models/inference-principal.model';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';
import { ProcessingEmbeddingBilling } from './processing-embedding-billing.service';

const ORG_ID = '00000000-0000-0000-0000-0000000000a1' as UUID;
const UPLOADER_ID = '00000000-0000-0000-0000-0000000000b2' as UUID;
const BILLING = {
  organizationId: ORG_ID,
  attribution: Attribution.user(UPLOADER_ID),
  category: UsageCategory.DOCUMENT_PROCESSING,
};
// Priced in the catalog like a language model: EUR per 1M tokens.
const MISTRAL_EMBED = {
  provider: ModelProvider.MISTRAL,
  name: 'mistral-embed',
  inputTokenCost: 0.1,
  outputTokenCost: 0,
};
const UNPRICED_EMBED = {
  provider: ModelProvider.MISTRAL,
  name: 'mistral-embed',
};
const FREE_EMBED = { ...MISTRAL_EMBED, inputTokenCost: 0 };

describe('ProcessingEmbeddingBilling', () => {
  let admitted: InferencePrincipal[];
  let budgetExhausted: boolean;
  let recorded: CollectUsageCommand[];
  let failRecording: boolean;

  function billing(): ProcessingEmbeddingBilling {
    const paidCalls = new PaidCallBilling(
      {
        ensureCreditsAvailable: async (principal: InferencePrincipal) => {
          admitted.push(principal);
          if (budgetExhausted) throw new CreditBudgetExceededError();
        },
      } as never,
      {
        execute: async (command: CollectUsageCommand) => {
          if (failRecording) throw new Error('usage table unavailable');
          recorded.push(command);
        },
      } as never,
    );
    return new ProcessingEmbeddingBilling(
      new AdmitPaidCallUseCase(paidCalls),
      new RecordPaidCallUseCase(paidCalls),
    );
  }

  beforeEach(() => {
    admitted = [];
    budgetExhausted = false;
    recorded = [];
    failRecording = false;
  });

  it('records the input tokens of all embedding calls of an attempt as one entry for the uploader, at the catalog token cost of the model', async () => {
    const meter = billing().start(BILLING)!;

    await meter.admit(MISTRAL_EMBED);
    meter.count(MISTRAL_EMBED, 1200);
    meter.count(MISTRAL_EMBED, 800);
    await meter.admit(MISTRAL_EMBED);
    meter.count(MISTRAL_EMBED, 500);
    await meter.record();

    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({
      organizationId: ORG_ID,
      attribution: { userId: UPLOADER_ID },
      category: UsageCategory.DOCUMENT_PROCESSING,
    });
    const consumption = recorded[0].consumption as TokenConsumption;
    expect(consumption).toBeInstanceOf(TokenConsumption);
    expect(consumption).toMatchObject({
      inputTokens: 2500,
      outputTokens: 0,
      providerModel: { provider: 'mistral', modelName: 'mistral-embed' },
    });
    expect(consumption.cost()).toBeCloseTo(0.00025);
    expect(admitted).toEqual([
      { orgId: ORG_ID, userId: UPLOADER_ID },
      { orgId: ORG_ID, userId: UPLOADER_ID },
    ]);
  });

  it('records an entry without a charge while the catalog model has no token cost', async () => {
    const meter = billing().start(BILLING)!;

    await meter.admit(UNPRICED_EMBED);
    meter.count(UNPRICED_EMBED, 300);
    await meter.record();

    expect(recorded).toHaveLength(1);
    expect(recorded[0].consumption.cost()).toBeNull();
  });

  it('refuses to embed with a priced model once the budget is exhausted', async () => {
    budgetExhausted = true;
    const meter = billing().start(BILLING)!;

    await expect(meter.admit(MISTRAL_EMBED)).rejects.toBeInstanceOf(
      CreditBudgetExceededError,
    );
  });

  it.each([
    ['no token cost', UNPRICED_EMBED],
    ['a token cost of 0', FREE_EMBED],
  ])(
    'embeds with a model with %s although the budget is exhausted',
    async (_, model) => {
      budgetExhausted = true;
      const meter = billing().start(BILLING)!;

      await expect(meter.admit(model)).resolves.toBeUndefined();
    },
  );

  it('fails a paid call that reports no input tokens', async () => {
    const meter = billing().start(BILLING)!;
    await meter.admit(MISTRAL_EMBED);

    expect(() => meter.count(MISTRAL_EMBED, null)).toThrow(
      EmbeddingsProcessingError,
    );
  });

  it.each([
    ['no token cost', UNPRICED_EMBED],
    ['a token cost of 0', FREE_EMBED],
  ])(
    'accepts a call without input tokens of a model with %s',
    async (_, model) => {
      const meter = billing().start(BILLING)!;
      await meter.admit(model);

      expect(() => meter.count(model, null)).not.toThrow();
      await meter.record();
      expect(recorded).toHaveLength(0);
    },
  );

  it('records the calls of an attempt once, whether it ends in READY or fails afterwards', async () => {
    const meter = billing().start(BILLING)!;
    await meter.admit(MISTRAL_EMBED);
    meter.count(MISTRAL_EMBED, 400);

    await meter.record();
    await meter.recordRemaining();

    expect(recorded).toHaveLength(1);
  });

  it('records the calls of a failed attempt without failing it again when recording fails', async () => {
    const meter = billing().start(BILLING)!;
    await meter.admit(MISTRAL_EMBED);
    meter.count(MISTRAL_EMBED, 400);
    failRecording = true;

    await expect(meter.recordRemaining()).resolves.toBeUndefined();
  });
});
