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
import { FairUseLimitReachedError } from 'src/iam/quotas/application/quotas.errors';
import { FairUseCheckpoint } from 'src/iam/quotas/domain/fair-use-checkpoint';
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
    factory = new CreditGateHookFactory(
      paidCalls.admitPaidCall,
      paidCalls.checkFairUse,
    );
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
            principal: { userId, orgId },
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
            principal: { userId, orgId },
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

  it('stops a run before its next model call once the user reaches the in-run fair-use ceiling', async () => {
    const provider = new MockProvider([
      [{ usage: { inputTokens: 4 }, finishReason: 'stop' }],
      textTurn('Not called'),
    ]);
    paidCalls.fairUse.mockImplementation(async (query) => {
      const ceilingReached =
        query.checkpoint === FairUseCheckpoint.IN_RUN &&
        provider.requests.length > 0;
      if (ceilingReached) {
        throw new FairUseLimitReachedError({
          availableAt: '2026-12-16T14:30:00.000Z',
          window: 'short',
        });
      }
    });

    const events = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            principal: { userId, orgId },
            resolveModel: () => model,
          }),
        ],
        retry: { maxRetries: 1 },
      }),
    );

    expect(provider.requests).toHaveLength(1);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'error',
        code: 'FAIR_USE_LIMIT_REACHED',
        details: {
          availableAt: '2026-12-16T14:30:00.000Z',
          window: 'short',
          modelTurn: 1,
        },
      }),
    );
  });
});
