import type { UUID } from 'crypto';
import {
  aUserContext,
  createMockContextService,
  TEST_ORG_ID,
  TEST_USER_ID,
} from 'src/common/context/testing/context.fixtures';
import { FeatureFlag } from 'src/config/feature-flag';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/testing/feature-flags.fixtures';
import type { FindUserMemoryUseCase } from 'src/domain/memory/application/use-cases/find-user-memory/find-user-memory.use-case';
import { MemoryEntry } from 'src/domain/memory/domain/memory-entry.entity';
import type { GetDefaultModelUseCase } from 'src/domain/models/application/use-cases/get-default-model/get-default-model.use-case';
import type { GetEffectiveLanguageModelsUseCase } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.use-case';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { HasPersonalSkillUseCase } from 'src/domain/skills/application/use-cases/has-personal-skill/has-personal-skill.use-case';
import type { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import type { HasThreadsUseCase } from 'src/domain/threads/application/use-cases/has-threads/has-threads.use-case';
import type { FindOrgByIdUseCase } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.use-case';
import type { GetUserSystemPromptUseCase } from 'src/domain/chat-settings/application/use-cases/get-user-system-prompt/get-user-system-prompt.use-case';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { GetOnboardingStageUseCase } from './get-onboarding-stage.use-case';

const OTHER_ORG_ID = '44444444-4444-4444-8444-444444444444' as UUID;

function permit(
  name: string,
  {
    canUseTools = true,
    ...policy
  }: {
    memoryAccess?: boolean;
    anonymousOnly?: boolean;
    canUseTools?: boolean;
  } = {},
): PermittedLanguageModel {
  return new PermittedLanguageModel({
    model: new LanguageModel({
      name,
      aliases: [name],
      displayName: name,
      provider: ModelProvider.MISTRAL,
      canStream: true,
      canUseTools,
      isReasoning: false,
      isArchived: false,
      canVision: false,
      contextWindowSize: 128_000,
    }),
    orgId: TEST_ORG_ID,
    ...policy,
  });
}

function memory(key: string, content: string): MemoryEntry {
  return new MemoryEntry({ userId: TEST_USER_ID, key, content });
}

const MEMORY_MODEL = permit('mistral-large', { memoryAccess: true });

const PERSONAL = memory(
  'personal',
  'Sachbearbeiterin im Bauamt der Stadt Musterstadt',
);

function setup(
  options: {
    memoryEnabled?: boolean;
    entries?: MemoryEntry[];
    models?: PermittedLanguageModel[];
    defaultModel?: PermittedLanguageModel;
    ownsPersonalSkill?: boolean;
    mayManageSkills?: boolean;
    hasChats?: boolean;
    instructions?: string;
    role?: UserRole;
    orgSetUp?: boolean;
  } = {},
) {
  const models = options.models ?? [];
  const useCase = new GetOnboardingStageUseCase(
    createResolveFeatureFlagsUseCase({
      [TEST_ORG_ID]:
        (options.memoryEnabled ?? true) ? [FeatureFlag.Memory] : [],
      [OTHER_ORG_ID]: [FeatureFlag.Memory],
    }),
    createMockContextService(
      aUserContext({ role: options.role ?? UserRole.USER }),
    ),
    {
      execute: jest.fn().mockResolvedValue(options.entries ?? []),
    } as unknown as FindUserMemoryUseCase,
    {
      execute: jest.fn().mockResolvedValue({ models, overrideTeamIds: [] }),
    } as unknown as GetEffectiveLanguageModelsUseCase,
    {
      execute: jest.fn().mockResolvedValue(options.defaultModel ?? models[0]),
    } as unknown as GetDefaultModelUseCase,
    {
      execute: jest.fn().mockResolvedValue(options.ownsPersonalSkill ?? false),
    } as unknown as HasPersonalSkillUseCase,
    {
      execute: jest.fn().mockResolvedValue(options.mayManageSkills ?? true),
    } as unknown as HasPermissionUseCase,
    {
      execute: jest.fn().mockResolvedValue(options.hasChats ?? true),
    } as unknown as HasThreadsUseCase,
    {
      execute: jest.fn().mockResolvedValue({
        name: 'Stadt Musterstadt',
        setupCompletedAt: (options.orgSetUp ?? true) ? new Date() : null,
      }),
    } as unknown as FindOrgByIdUseCase,
    {
      execute: jest
        .fn()
        .mockResolvedValue(
          options.instructions === undefined
            ? null
            : { systemPrompt: options.instructions },
        ),
    } as unknown as GetUserSystemPromptUseCase,
  );
  return useCase.execute();
}

describe('GetOnboardingStageUseCase', () => {
  describe('without personal memory', () => {
    it('offers the profile chat on the default model when it has memory', async () => {
      const defaultModel = permit('mistral-large', { memoryAccess: true });
      const other = permit('gpt-4o', { memoryAccess: true });

      await expect(
        setup({
          entries: [memory('preferences', 'Bitte duzen')],
          models: [other, defaultModel],
          defaultModel,
        }),
      ).resolves.toEqual({
        stage: 'profile',
        modelId: defaultModel.id,
        orgName: null,
        orgSetup: false,
      });
    });

    it('welcomes a user who has no chats yet, greeting them from their organization', async () => {
      const defaultModel = permit('mistral-large', { memoryAccess: true });

      await expect(
        setup({ models: [defaultModel], defaultModel, hasChats: false }),
      ).resolves.toEqual({
        stage: 'welcome',
        modelId: defaultModel.id,
        orgName: 'Stadt Musterstadt',
        orgSetup: false,
      });
    });

    it('offers no welcome to a user without chats when no model can record the profile', async () => {
      await expect(
        setup({
          models: [permit('mistral-large', { canUseTools: false })],
          hasChats: false,
        }),
      ).resolves.toEqual({
        stage: null,
        modelId: null,
        orgName: null,
        orgSetup: false,
      });
    });

    it('offers the profile chat on a model with memory when the default has none', async () => {
      const defaultModel = permit('mistral-large');
      const withMemory = permit('gpt-4o', { memoryAccess: true });

      await expect(
        setup({ models: [defaultModel, withMemory], defaultModel }),
      ).resolves.toEqual({
        stage: 'profile',
        modelId: withMemory.id,
        orgName: null,
        orgSetup: false,
      });
    });

    it('offers the profile chat on a model with tools when the default has memory but no tools', async () => {
      const defaultModel = permit('mistral-large', {
        memoryAccess: true,
        canUseTools: false,
      });
      const withTools = permit('gpt-4o', { memoryAccess: true });

      await expect(
        setup({ models: [defaultModel, withTools], defaultModel }),
      ).resolves.toEqual({
        stage: 'profile',
        modelId: withTools.id,
        orgName: null,
        orgSetup: false,
      });
    });

    it('offers the profile chat on a model with tools, kept in the personal instructions, when no model with memory can use tools', async () => {
      const withTools = permit('gpt-4o');
      await expect(
        setup({
          models: [
            permit('mistral-large', { memoryAccess: true, canUseTools: false }),
            withTools,
          ],
        }),
      ).resolves.toEqual({
        stage: 'profile',
        modelId: withTools.id,
        orgName: null,
        orgSetup: false,
      });
    });

    it('offers the profile chat, kept in the personal instructions, when no model has memory', async () => {
      const model = permit('mistral-large');
      await expect(setup({ models: [model] })).resolves.toEqual({
        stage: 'profile',
        modelId: model.id,
        orgName: null,
        orgSetup: false,
      });
    });

    it('offers no onboarding when the only model with tools is forced into anonymous mode', async () => {
      await expect(
        setup({
          models: [
            permit('mistral-large', {
              memoryAccess: true,
              anonymousOnly: true,
            }),
          ],
        }),
      ).resolves.toEqual({
        stage: null,
        modelId: null,
        orgName: null,
        orgSetup: false,
      });
    });
  });

  describe('with personal memory', () => {
    it('offers the first-skill chat to a user without a personal skill who may create one', async () => {
      await expect(
        setup({
          models: [MEMORY_MODEL],
          entries: [PERSONAL],
          ownsPersonalSkill: false,
          mayManageSkills: true,
        }),
      ).resolves.toEqual({
        stage: 'first_skill',
        modelId: null,
        orgName: null,
        orgSetup: false,
      });
    });

    it('offers no hint once the user owns a personal skill', async () => {
      await expect(
        setup({
          models: [MEMORY_MODEL],
          entries: [PERSONAL],
          ownsPersonalSkill: true,
        }),
      ).resolves.toEqual({
        stage: null,
        modelId: null,
        orgName: null,
        orgSetup: false,
      });
    });

    it('offers no hint to a user without manage_skills', async () => {
      await expect(
        setup({
          models: [MEMORY_MODEL],
          entries: [PERSONAL],
          mayManageSkills: false,
        }),
      ).resolves.toEqual({
        stage: null,
        modelId: null,
        orgName: null,
        orgSetup: false,
      });
    });
  });

  it("offers no onboarding while the user's org has memory off, even while another org has it on", async () => {
    await expect(
      setup({
        memoryEnabled: false,
        models: [permit('mistral-large', { memoryAccess: true })],
        hasChats: false,
      }),
    ).resolves.toEqual({
      stage: null,
      modelId: null,
      orgName: null,
      orgSetup: false,
    });
  });

  describe('when no model has memory access', () => {
    const model = permit('mistral-large');

    it('welcomes a new user, whose profile goes into the personal instructions', async () => {
      await expect(
        setup({ models: [model], hasChats: false }),
      ).resolves.toEqual({
        stage: 'welcome',
        modelId: model.id,
        orgName: 'Stadt Musterstadt',
        orgSetup: false,
      });
    });

    it('counts saved personal instructions as the profile and moves on to the first skill', async () => {
      await expect(
        setup({
          models: [model],
          instructions: 'Sachbearbeiterin im Bauamt, bitte knapp antworten.',
        }),
      ).resolves.toEqual({
        stage: 'first_skill',
        modelId: null,
        orgName: null,
        orgSetup: false,
      });
    });

    it('ignores personal memory, which no run can read then', async () => {
      await expect(
        setup({ models: [model], entries: [PERSONAL] }),
      ).resolves.toEqual({
        stage: 'profile',
        modelId: model.id,
        orgName: null,
        orgSetup: false,
      });
    });
  });
  describe('while the organization is not set up', () => {
    it('welcomes an admin into the setup even before any model is enabled', async () => {
      await expect(
        setup({
          models: [],
          hasChats: false,
          role: UserRole.ADMIN,
          orgSetUp: false,
        }),
      ).resolves.toEqual({
        stage: 'welcome',
        modelId: null,
        orgName: 'Stadt Musterstadt',
        orgSetup: true,
      });
    });

    it('welcomes an admin into the setup on the model the chat will use', async () => {
      await expect(
        setup({
          models: [MEMORY_MODEL],
          hasChats: false,
          role: UserRole.ADMIN,
          orgSetUp: false,
        }),
      ).resolves.toEqual({
        stage: 'welcome',
        modelId: MEMORY_MODEL.id,
        orgName: 'Stadt Musterstadt',
        orgSetup: true,
      });
    });

    it('leaves the setup to admins: a member without a model gets no welcome', async () => {
      await expect(
        setup({ models: [], hasChats: false, orgSetUp: false }),
      ).resolves.toEqual({
        stage: null,
        modelId: null,
        orgName: null,
        orgSetup: false,
      });
    });

    it('offers an admin with chats no setup and, without a model, no stage', async () => {
      await expect(
        setup({
          models: [],
          hasChats: true,
          role: UserRole.ADMIN,
          orgSetUp: false,
        }),
      ).resolves.toEqual({
        stage: null,
        modelId: null,
        orgName: null,
        orgSetup: false,
      });
    });
  });

  it('skips the setup for an admin once the organization is set up', async () => {
    await expect(
      setup({ models: [MEMORY_MODEL], hasChats: false, role: UserRole.ADMIN }),
    ).resolves.toMatchObject({ stage: 'welcome', orgSetup: false });
  });
});
