import { textTurn, type ModelProvider } from '@ayunis/agent-runtime';
import { randomUUID } from 'crypto';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import {
  aPaidCallFixture,
  type PaidCallFixture,
} from 'src/iam/quotas/testing/paid-call.fixtures';
import {
  ConversationSummarizer,
  type ConversationSummaryCall,
} from './conversation-summarizer.service';

const SUMMARY = 'Die Bürgerin fragt nach einem Termin im Bürgerbüro.';

describe('ConversationSummarizer', () => {
  const userId = randomUUID();
  const orgId = randomUUID();
  const model = {
    name: 'mistral-large',
    inputTokenCost: 2,
    outputTokenCost: 6,
    consumesCredits: true,
  } as LanguageModel;
  let paidCalls: PaidCallFixture;
  let summarizer: ConversationSummarizer;

  beforeEach(() => {
    paidCalls = aPaidCallFixture();
    summarizer = new ConversationSummarizer(
      paidCalls.admitPaidCall,
      paidCalls.recordPaidCall,
      paidCalls.checkFairUse,
    );
  });

  function aCall(): ConversationSummaryCall {
    const turn = textTurn(SUMMARY, { inputTokens: 900, outputTokens: 40 });
    const provider: ModelProvider = {
      name: 'mock',
      async *stream() {
        paidCalls.steps.push('provider');
        yield* turn;
      },
    };
    return {
      provider,
      model,
      principal: { userId, orgId },
      mode: null,
      request: {
        instructions: 'Beantworte Fragen zum Bürgerbüro.',
        messages: [
          {
            role: 'user',
            content: [{ type: 'text', text: 'Wann ist das Bürgerbüro offen?' }],
          },
        ],
        tools: [],
      },
    };
  }

  it('admits the summary call, makes it and records it before returning the summary', async () => {
    const summary = await summarizer.summarize(aCall());
    paidCalls.steps.push('returned');

    expect(summary).toBe(SUMMARY);
    expect(paidCalls.steps).toEqual([
      'admit',
      'fair-use',
      'provider',
      'record',
      'returned',
    ]);
    expect(paidCalls.credits).toHaveBeenCalledWith({ userId, orgId });
    expect(paidCalls.usage).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: orgId,
        attribution: Attribution.user(userId),
        category: UsageCategory.CHAT,
        consumption: expect.objectContaining({
          inputTokens: 900,
          outputTokens: 40,
        }) as unknown,
        mode: null,
        executionPath: 'agent_runtime',
      }),
    );
  });

  it('makes no summary call when credits are exhausted', async () => {
    const refusal = new CreditBudgetExceededError({
      orgId,
      creditsUsed: 105,
      monthlyCredits: 100,
    });
    paidCalls.credits.mockRejectedValue(refusal);

    await expect(summarizer.summarize(aCall())).rejects.toBe(refusal);
    expect(paidCalls.steps).toEqual([]);
  });

  it('returns no summary when its usage cannot be recorded', async () => {
    const failure = new Error('usage database unavailable');
    paidCalls.usage.mockRejectedValue(failure);

    await expect(summarizer.summarize(aCall())).rejects.toBe(failure);
    expect(paidCalls.steps).toEqual(['admit', 'fair-use', 'provider']);
  });
});
