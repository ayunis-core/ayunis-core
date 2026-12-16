import { Test } from '@nestjs/testing';
import { ContextService } from 'src/common/context/services/context.service';
import { createMockContextService } from 'src/common/context/testing/context.fixtures';
import { InferenceCallService } from 'src/domain/models/application/services/inference-call.service';
import { InferenceFailedError } from 'src/domain/models/application/models.errors';
import { GetInferenceUseCase } from 'src/domain/models/application/use-cases/get-inference/get-inference.use-case';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { FairUseLimitReachedError } from 'src/iam/quotas/application/quotas.errors';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import {
  aPaidCallFixture,
  type PaidCallFixture,
} from 'src/iam/quotas/testing/paid-call.fixtures';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import {
  RoutinePromptImprovementFailedError,
  UnexpectedRoutineError,
} from 'src/domain/routines/application/routines.errors';
import { RoutineModelService } from 'src/domain/routines/application/services/routine-model.service';
import {
  TEST_ORG_ID,
  TEST_USER_ID,
} from 'src/domain/routines/testing/routine.fixtures';
import { ImproveRoutinePromptCommand } from './improve-routine-prompt.command';
import { ImproveRoutinePromptUseCase } from './improve-routine-prompt.use-case';

const PAID_MODEL = {
  id: 'org-model',
  provider: 'bedrock',
  name: 'municipal-assistant',
  inputTokenCost: 2,
  outputTokenCost: 6,
};
const DRAFT = 'Schau jeden Morgen ins Amtsblatt, ob was Wichtiges drin ist.';
const REWRITE =
  'Prüfe das heutige Amtsblatt auf Bekanntmachungen zum Gewerberecht.';

function answer(text: string, usage = { inputTokens: 120, outputTokens: 30 }) {
  return { content: [{ type: 'text', text }], meta: usage };
}

describe('ImproveRoutinePromptUseCase', () => {
  let useCase: ImproveRoutinePromptUseCase;
  const complete = jest.fn();
  const forPromptImprovement = jest.fn();
  let paidCalls: PaidCallFixture;

  beforeEach(async () => {
    jest.resetAllMocks();
    complete.mockResolvedValue(answer(REWRITE));
    forPromptImprovement.mockResolvedValue(PAID_MODEL);
    paidCalls = aPaidCallFixture();
    const module = await Test.createTestingModule({
      providers: [
        ImproveRoutinePromptUseCase,
        GetInferenceUseCase,
        ...paidCalls.providers,
        { provide: InferenceCallService, useValue: { complete } },
        { provide: RoutineModelService, useValue: { forPromptImprovement } },
        { provide: ContextService, useValue: createMockContextService() },
      ],
    }).compile();
    useCase = module.get(ImproveRoutinePromptUseCase);
  });

  function aCommand(
    overrides: Partial<
      ConstructorParameters<typeof ImproveRoutinePromptCommand>[0]
    > = {},
  ) {
    return new ImproveRoutinePromptCommand({
      name: 'Amtsblatt',
      prompt: DRAFT,
      ...overrides,
    });
  }

  function sentPrompt(): string {
    return complete.mock.calls[0][0].messages[0].content[0].text as string;
  }

  it('returns the rewritten task', async () => {
    await expect(useCase.execute(aCommand())).resolves.toBe(REWRITE);
  });

  it("rewrites the author's draft, not a stored routine", async () => {
    await useCase.execute(aCommand());

    expect(sentPrompt()).toContain(DRAFT);
    expect(sentPrompt()).toContain('Routine name: Amtsblatt');
  });

  it.each([
    ['de', 'German'],
    ['en', 'English'],
    [undefined, 'English'],
  ] as const)(
    'falls back to the UI language %s when the draft has none',
    async (language, fallback) => {
      await useCase.execute(aCommand({ language, prompt: '12345' }));

      expect(sentPrompt()).toContain(
        `If the language cannot be confidently determined, write in ${fallback}`,
      );
    },
  );

  it('does not call the model when the caller is over a limit', async () => {
    paidCalls.fairUse.mockRejectedValue(
      new FairUseLimitReachedError({
        availableAt: '2026-12-16T14:30:00.000Z',
        window: 'short',
      }),
    );

    await expect(useCase.execute(aCommand())).rejects.toThrow(
      FairUseLimitReachedError,
    );
    expect(complete).not.toHaveBeenCalled();
  });

  it('does not call the model when the caller’s credits are used up', async () => {
    paidCalls.credits.mockRejectedValue(
      new CreditBudgetExceededError({
        orgId: TEST_ORG_ID,
        creditsUsed: 105,
        monthlyCredits: 100,
      }),
    );

    await expect(useCase.execute(aCommand())).rejects.toThrow(
      CreditBudgetExceededError,
    );
    expect(complete).not.toHaveBeenCalled();
  });

  it('checks the limits of the caller for the model it calls', async () => {
    await useCase.execute(aCommand());

    const principal = { userId: TEST_USER_ID, orgId: TEST_ORG_ID };
    expect(paidCalls.fairUse).toHaveBeenCalledWith(
      new CheckFairUseQuery(
        principal,
        TokenPricing.of(PAID_MODEL as unknown as LanguageModel),
      ),
    );
    expect(paidCalls.credits).toHaveBeenCalledWith(principal);
    expect(complete.mock.calls[0][0].model).toBe(PAID_MODEL);
  });

  it('admits the call before the model runs and records it before returning the rewrite', async () => {
    complete.mockImplementation(async () => {
      paidCalls.steps.push('inference');
      return answer(REWRITE);
    });

    await useCase.execute(aCommand());
    paidCalls.steps.push('returned');

    expect(paidCalls.steps).toEqual([
      'fair-use',
      'admit',
      'inference',
      'record',
      'returned',
    ]);
  });

  it('charges the tokens the rewrite used', async () => {
    await useCase.execute(aCommand());

    expect(paidCalls.usage).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: TEST_ORG_ID,
        attribution: Attribution.user(TEST_USER_ID),
        category: UsageCategory.CHAT,
        consumption: expect.objectContaining({
          inputTokens: 120,
          outputTokens: 30,
        }) as unknown,
      }),
    );
  });

  it('fails the rewrite when a paid model reports no usage', async () => {
    complete.mockResolvedValue({
      content: [{ type: 'text', text: REWRITE }],
      meta: {},
    });

    await expect(useCase.execute(aCommand())).rejects.toThrow(
      RoutinePromptImprovementFailedError,
    );
  });

  it('returns the rewrite of a free model that reports no usage', async () => {
    forPromptImprovement.mockResolvedValue({
      id: 'free',
      provider: 'ollama',
      name: 'local',
    });
    complete.mockResolvedValue({
      content: [{ type: 'text', text: REWRITE }],
      meta: {},
    });

    await expect(useCase.execute(aCommand())).resolves.toBe(REWRITE);
  });

  it('does not hand out the rewrite when its usage cannot be stored', async () => {
    paidCalls.usage.mockRejectedValue(new Error('usage database unavailable'));

    await expect(useCase.execute(aCommand())).rejects.toThrow(
      UnexpectedRoutineError,
    );
  });

  it('charges a truncated rewrite even though it is rejected', async () => {
    complete.mockResolvedValue({
      ...answer('Prüfe zuerst das', { inputTokens: 500, outputTokens: 1024 }),
      finishReason: 'length',
    });

    await expect(useCase.execute(aCommand())).rejects.toThrow(
      InferenceFailedError,
    );
    expect(paidCalls.usage).toHaveBeenCalledWith(
      expect.objectContaining({
        consumption: expect.objectContaining({
          inputTokens: 500,
          outputTokens: 1024,
        }) as unknown,
      }),
    );
  });

  it.each(['', '" "'])(
    'reports the answer %p instead of clearing the task',
    async (text) => {
      complete.mockResolvedValue(answer(text));

      await expect(useCase.execute(aCommand())).rejects.toThrow(
        RoutinePromptImprovementFailedError,
      );
    },
  );
});
