import {
  MockProvider,
  run,
  textTurn,
  type RunEvent,
} from '@ayunis/agent-runtime';
import type { UUID } from 'crypto';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import {
  aPaidCallFixture,
  type PaidCallFixture,
} from 'src/iam/quotas/testing/paid-call.fixtures';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import { CreditGateHookFactory } from './credit-gate-hook.factory';

const userId = '223e4567-e89b-12d3-a456-426614174000' as UUID;
const orgId = '323e4567-e89b-12d3-a456-426614174000' as UUID;
const model = {
  name: 'Municipal Assistant',
  inputTokenCost: 2,
  outputTokenCost: 6,
} as LanguageModel;
const billing = {
  organizationId: orgId,
  attribution: Attribution.user(userId),
  category: UsageCategory.CHAT,
};

const messages = [
  {
    role: 'user' as const,
    content: [{ type: 'text' as const, text: 'When does the office open?' }],
  },
];

async function collectEvents(
  events: AsyncIterable<RunEvent>,
): Promise<RunEvent[]> {
  const collected: RunEvent[] = [];
  for await (const event of events) collected.push(event);
  return collected;
}

describe('CreditGateHookFactory', () => {
  let paidCalls: PaidCallFixture;
  let factory: CreditGateHookFactory;

  beforeEach(() => {
    paidCalls = aPaidCallFixture();
    factory = new CreditGateHookFactory(paidCalls.admitPaidCall);
  });

  it('checks monetary policy before every actual model call', async () => {
    const provider = new MockProvider([
      [{ usage: { inputTokens: 4 }, finishReason: 'stop' }],
      textTurn('The office opens at 8.'),
    ]);
    const requestsSentAtAdmission: number[] = [];
    paidCalls.credits.mockImplementation(async () => {
      requestsSentAtAdmission.push(provider.requests.length);
    });

    await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            resolveModel: () => model,
          }),
        ],
        retry: { maxRetries: 1 },
      }),
    );

    expect(requestsSentAtAdmission).toEqual([0, 1]);
    expect(provider.requests).toHaveLength(2);
    expect(paidCalls.credits).toHaveBeenNthCalledWith(1, { userId, orgId });
    expect(paidCalls.credits).toHaveBeenNthCalledWith(2, { userId, orgId });
  });

  it('preserves credit policy codes and metadata through the runtime boundary', async () => {
    paidCalls.credits.mockRejectedValue(
      new CreditBudgetExceededError({
        orgId,
        creditsUsed: 105,
        monthlyCredits: 100,
      }),
    );
    const provider = new MockProvider([textTurn('Not called')]);

    const events = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            resolveModel: () => model,
          }),
        ],
      }),
    );

    expect(provider.requests).toHaveLength(0);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'error',
        code: 'CREDIT_BUDGET_EXCEEDED',
        details: {
          orgId,
          creditsUsed: 105,
          monthlyCredits: 100,
          modelTurn: 1,
        },
      }),
    );
  });
});
