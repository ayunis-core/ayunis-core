import { Test } from '@nestjs/testing';
import {
  aUserContext,
  getFromUserContext,
} from 'src/common/context/testing/context.fixtures';
import { randomUUID } from 'crypto';
import { ContextService } from 'src/common/context/services/context.service';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { InferenceCallService } from 'src/domain/models/application/services/inference-call.service';
import { InferenceFailedError } from 'src/domain/models/application/models.errors';
import { GetInferenceUseCase } from 'src/domain/models/application/use-cases/get-inference/get-inference.use-case';
import type { CollectCriticalUsageCommand } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.command';
import type { TokenConsumption } from 'src/domain/usage/domain/consumptions/token-consumption';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import {
  aPaidCallFixture,
  type PaidCallFixture,
} from 'src/iam/quotas/testing/paid-call.fixtures';
import { SkillTextModelResolver } from 'src/domain/skills/application/services/skill-text-model-resolver.service';
import { SkillAuthorizationService } from 'src/domain/skills/application/services/skill-authorization.service';
import {
  SkillTextImprovementFailedError,
  UnexpectedSkillError,
} from 'src/domain/skills/application/skills.errors';
import { FairUseLimitReachedError } from 'src/iam/quotas/application/quotas.errors';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import {
  ImproveSkillTextCommand,
  SkillTextField,
} from './improve-skill-text.command';
import { ImproveSkillTextUseCase } from './improve-skill-text.use-case';

describe('ImproveSkillTextUseCase', () => {
  const userId = randomUUID();
  const orgId = randomUUID();
  let useCase: ImproveSkillTextUseCase;
  let getInference: { execute: jest.Mock };
  let modelResolver: { resolve: jest.Mock };
  let paidCalls: PaidCallFixture;
  let authorization: { requireTextImprovement: jest.Mock };
  const permittedModel = {
    model: {
      id: 'org-model',
      consumesCredits: true,
      inputTokenCost: 2,
      outputTokenCost: 6,
    },
  };

  function answer(text: string) {
    return {
      content: [{ type: 'text', text }],
      meta: { inputTokens: 120, outputTokens: 30 },
    };
  }

  async function setup(
    values: Record<string, unknown> = { ...aUserContext({ userId, orgId }) },
  ) {
    getInference = {
      execute: jest
        .fn()
        .mockResolvedValue(answer('Wenn es um Fristen bei Bauanträgen geht.')),
    };
    modelResolver = { resolve: jest.fn().mockResolvedValue(permittedModel) };
    paidCalls = aPaidCallFixture();
    authorization = {
      requireTextImprovement: jest.fn().mockResolvedValue(undefined),
    };
    const module = await Test.createTestingModule({
      providers: [
        ImproveSkillTextUseCase,
        GetInferenceUseCase,
        ...paidCalls.providers,
        {
          provide: InferenceCallService,
          useValue: {
            complete: getInference.execute,
          },
        },
        { provide: SkillTextModelResolver, useValue: modelResolver },
        {
          provide: ContextService,
          useValue: { get: (key: string) => values[key] },
        },
        { provide: SkillAuthorizationService, useValue: authorization },
      ],
    }).compile();
    useCase = module.get(ImproveSkillTextUseCase);
  }

  beforeEach(async () => {
    await setup();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  function aCommand(field = SkillTextField.TRIGGER) {
    return new ImproveSkillTextCommand({
      field,
      name: 'Fristenprüfung',
      trigger: 'Immer wenn relevant',
      instructions: 'Prüfe die Fristen im Bauantrag.',
    });
  }

  it('returns the rewritten text for the requested field', async () => {
    await expect(useCase.execute(aCommand())).resolves.toBe(
      'Wenn es um Fristen bei Bauanträgen geht.',
    );
  });

  it('shows the model both texts so each can inform the other', async () => {
    await useCase.execute(aCommand(SkillTextField.INSTRUCTIONS));

    const prompt = getInference.execute.mock.calls[0][0].messages[0].content[0]
      .text as string;

    expect(prompt).toContain('Immer wenn relevant');
    expect(prompt).toContain('Prüfe die Fristen im Bauantrag.');
    expect(prompt).toContain('INSTRUCTIONS');
  });

  it('calls no model when the caller may not edit skills in that editor', async () => {
    const workspaceId = randomUUID();
    authorization.requireTextImprovement.mockRejectedValue(
      new UnauthorizedAccessError(),
    );

    await expect(
      useCase.execute(
        new ImproveSkillTextCommand({
          field: SkillTextField.TRIGGER,
          trigger: 'Immer wenn relevant',
          instructions: 'Prüfe die Fristen im Bauantrag.',
          workspaceId,
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedAccessError);
    expect(authorization.requireTextImprovement).toHaveBeenCalledWith(
      workspaceId,
    );
    expect(getInference.execute).not.toHaveBeenCalled();
  });

  it('calls the model the resolver picked for the caller', async () => {
    await useCase.execute(aCommand());

    expect(modelResolver.resolve).toHaveBeenCalledWith(orgId, userId);
    expect(getInference.execute.mock.calls[0][0].model).toBe(
      permittedModel.model,
    );
  });

  it('checks the caller’s usage limits before calling the model and records its tokens before returning the rewrite', async () => {
    getInference.execute.mockImplementation(async () => {
      paidCalls.steps.push('inference');
      return answer('Wenn es um Fristen bei Bauanträgen geht.');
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
    const principal = { userId, orgId };
    expect(paidCalls.fairUse).toHaveBeenCalledWith(
      new CheckFairUseQuery(
        principal,
        TokenPricing.of(permittedModel.model as unknown as LanguageModel),
      ),
    );
    expect(paidCalls.credits).toHaveBeenCalledWith(principal);
  });

  it('does not call the model when the caller’s credits are used up', async () => {
    paidCalls.credits.mockRejectedValue(
      new CreditBudgetExceededError({
        orgId,
        creditsUsed: 105,
        monthlyCredits: 100,
      }),
    );

    await expect(useCase.execute(aCommand())).rejects.toThrow(
      CreditBudgetExceededError,
    );
    expect(getInference.execute).not.toHaveBeenCalled();
  });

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
    expect(getInference.execute).not.toHaveBeenCalled();
  });

  it('counts the tokens the rewrite used', async () => {
    await useCase.execute(aCommand());

    expect(paidCalls.usage).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: orgId,
        attribution: Attribution.user(userId),
        category: UsageCategory.CHAT,
        consumption: expect.objectContaining({
          inputTokens: 120,
          outputTokens: 30,
        }) as unknown,
      }),
    );
  });

  it('drops quotes the model wrapped around a single sentence', async () => {
    getInference.execute.mockResolvedValue(
      answer('"Wenn eine Frist genannt wird."'),
    );

    await expect(useCase.execute(aCommand())).resolves.toBe(
      'Wenn eine Frist genannt wird.',
    );
  });

  it('reports an empty answer instead of clearing the field', async () => {
    getInference.execute.mockResolvedValue({
      content: [],
      meta: { inputTokens: 5, outputTokens: 0 },
    });

    await expect(useCase.execute(aCommand())).rejects.toThrow(
      SkillTextImprovementFailedError,
    );
  });

  it('reports an answer of only quotes instead of clearing the field', async () => {
    getInference.execute.mockResolvedValue(answer('" "'));

    await expect(useCase.execute(aCommand())).rejects.toThrow(
      SkillTextImprovementFailedError,
    );
  });

  it('keeps quoted keywords inside the rewritten text', async () => {
    getInference.execute.mockResolvedValue(answer('"Frist" oder "Termin"'));

    await expect(useCase.execute(aCommand())).resolves.toBe(
      '"Frist" oder "Termin"',
    );
  });

  it('drops typographic quotes the model wrapped around the answer', async () => {
    getInference.execute.mockResolvedValue(
      answer('“Wenn eine Frist genannt wird.”'),
    );

    await expect(useCase.execute(aCommand())).resolves.toBe(
      'Wenn eine Frist genannt wird.',
    );
  });

  it('drops the wrapping around an answer that contains an apostrophe', async () => {
    getInference.execute.mockResolvedValue(
      answer('"Geht\'s um Fristen im Bauantrag."'),
    );

    await expect(useCase.execute(aCommand())).resolves.toBe(
      "Geht's um Fristen im Bauantrag.",
    );
  });

  it('leaves a mismatched quote pair alone', async () => {
    const mismatched = `"Wenn eine Frist genannt wird.'`;
    getInference.execute.mockResolvedValue(answer(mismatched));

    await expect(useCase.execute(aCommand())).resolves.toBe(mismatched);
  });

  it('fails the rewrite when a paid model reports no usage', async () => {
    getInference.execute.mockResolvedValue({
      content: [{ type: 'text', text: 'Wenn Fristen genannt werden.' }],
      meta: {},
    });

    await expect(useCase.execute(aCommand())).rejects.toThrow(
      SkillTextImprovementFailedError,
    );
    expect(paidCalls.usage).not.toHaveBeenCalled();
  });

  it('returns the rewrite of a free model that reports no usage', async () => {
    modelResolver.resolve.mockResolvedValue({
      model: { id: 'free-model', consumesCredits: false },
    });
    getInference.execute.mockResolvedValue({
      content: [{ type: 'text', text: 'Wenn Fristen genannt werden.' }],
      meta: {},
    });

    await expect(useCase.execute(aCommand())).resolves.toBe(
      'Wenn Fristen genannt werden.',
    );
    expect(paidCalls.usage).not.toHaveBeenCalled();
  });

  it('does not hand out the rewrite when usage persistence fails', async () => {
    paidCalls.usage.mockRejectedValue(new Error('usage database unavailable'));

    await expect(useCase.execute(aCommand())).rejects.toThrow(
      UnexpectedSkillError,
    );
  });

  it('rejects an unauthenticated caller', async () => {
    await setup({});

    await expect(useCase.execute(aCommand())).rejects.toThrow(
      UnauthorizedAccessError,
    );
  });
});

describe('ImproveSkillTextUseCase with real inference accounting', () => {
  it('records consumed tokens even when a truncated rewrite is rejected', async () => {
    const orgId = randomUUID();
    const userId = randomUUID();
    const model = {
      id: randomUUID(),
      name: 'municipal-assistant',
      consumesCredits: true,
      inputTokenCost: 2,
      outputTokenCost: 6,
    };
    const charges: Array<{ inputTokens: number; outputTokens: number }> = [];
    const paidCalls = aPaidCallFixture();
    paidCalls.usage.mockImplementation(
      async ({ consumption }: CollectCriticalUsageCommand) => {
        const { inputTokens, outputTokens } = consumption as TokenConsumption;
        charges.push({ inputTokens, outputTokens });
      },
    );
    const module = await Test.createTestingModule({
      providers: [
        ImproveSkillTextUseCase,
        GetInferenceUseCase,
        ...paidCalls.providers,
        {
          provide: SkillTextModelResolver,
          useValue: { resolve: async () => ({ model }) },
        },
        {
          provide: ContextService,
          useValue: { get: getFromUserContext({ userId, orgId }) },
        },
        {
          provide: SkillAuthorizationService,
          useValue: { requireTextImprovement: async () => undefined },
        },
        {
          provide: InferenceCallService,
          useValue: {
            complete: async () => ({
              content: [{ type: 'text', text: 'Prüfe zuerst die' }],
              meta: { inputTokens: 500, outputTokens: 1024 },
              finishReason: 'length',
            }),
          },
        },
      ],
    }).compile();

    await expect(
      module.get(ImproveSkillTextUseCase).execute(
        new ImproveSkillTextCommand({
          field: SkillTextField.INSTRUCTIONS,
          trigger: 'Bei Bauanträgen',
          instructions: 'Prüfe die Vollständigkeit.',
        }),
      ),
    ).rejects.toThrow(InferenceFailedError);
    expect(charges).toEqual([{ inputTokens: 500, outputTokens: 1024 }]);
  });
});
