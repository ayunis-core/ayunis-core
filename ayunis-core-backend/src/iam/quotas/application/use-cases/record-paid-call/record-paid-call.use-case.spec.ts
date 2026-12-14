import { randomUUID } from 'crypto';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { CollectCriticalUsageCommand } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.command';
import type { CollectCriticalUsageUseCase } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.use-case';
import { UsageCollectionFailedError } from 'src/domain/usage/application/usage.errors';
import { TokenConsumption } from 'src/domain/usage/domain/consumptions/token-consumption';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import type { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { RecordPaidCallCommand } from './record-paid-call.command';
import { RecordPaidCallUseCase } from './record-paid-call.use-case';

describe('RecordPaidCallUseCase', () => {
  const orgId = randomUUID();
  const userId = randomUUID();
  const billing = {
    organizationId: orgId,
    attribution: Attribution.user(userId),
    category: UsageCategory.CHAT,
  };
  const paidModel = {
    provider: ModelProvider.MISTRAL,
    name: 'mistral-large',
    inputTokenCost: 2,
    outputTokenCost: 6,
  };
  const freeModel = { provider: ModelProvider.MISTRAL, name: 'open-model' };
  const missingUsage = () => new Error('the call reported no usage');

  let collected: CollectCriticalUsageCommand[];
  let collectCriticalUsage: { execute: jest.Mock };
  let useCase: RecordPaidCallUseCase;

  beforeEach(() => {
    collected = [];
    collectCriticalUsage = {
      execute: jest.fn(async (command: CollectCriticalUsageCommand) => {
        collected.push(command);
      }),
    };
    useCase = new RecordPaidCallUseCase(
      new PaidCallBilling(
        {} as InferenceAdmissionGuard,
        collectCriticalUsage as unknown as CollectCriticalUsageUseCase,
      ),
    );
  });

  it('persists the consumption of a reported call with its request, mode and run path', async () => {
    const requestId = randomUUID();

    await useCase.execute(
      new RecordPaidCallCommand({
        billing,
        pricing: TokenPricing.of(paidModel),
        quantities: { inputTokens: 1200, outputTokens: 300 },
        missingUsage,
        requestId,
        mode: ModelMode.AUTO,
        executionPath: 'agent_runtime',
      }),
    );

    expect(collected).toHaveLength(1);
    expect(collected[0]).toMatchObject({
      organizationId: orgId,
      attribution: Attribution.user(userId),
      category: UsageCategory.CHAT,
      requestId,
      mode: ModelMode.AUTO,
      executionPath: 'agent_runtime',
    });
    expect(collected[0].consumption).toBeInstanceOf(TokenConsumption);
    expect(collected[0].consumption.cost()).toBeCloseTo(0.0042);
  });

  it("fails a paid call that reported no usage with the caller's error and charges nothing", async () => {
    const error = missingUsage();

    await expect(
      useCase.execute(
        new RecordPaidCallCommand({
          billing,
          pricing: TokenPricing.of(paidModel),
          quantities: null,
          missingUsage: () => error,
        }),
      ),
    ).rejects.toBe(error);
    expect(collected).toEqual([]);
  });

  it('records nothing for a free call that reported no usage', async () => {
    await expect(
      useCase.execute(
        new RecordPaidCallCommand({
          billing,
          pricing: TokenPricing.of(freeModel),
          quantities: null,
          missingUsage,
        }),
      ),
    ).resolves.toBeUndefined();
    expect(collected).toEqual([]);
  });

  it('fails a call whose usage could not be persisted with the collection error', async () => {
    const error = new UsageCollectionFailedError('usage table unavailable');
    collectCriticalUsage.execute.mockRejectedValue(error);

    await expect(
      useCase.execute(
        new RecordPaidCallCommand({
          billing,
          pricing: TokenPricing.of(paidModel),
          quantities: { inputTokens: 10, outputTokens: 5 },
          missingUsage,
        }),
      ),
    ).rejects.toBe(error);
  });
});
