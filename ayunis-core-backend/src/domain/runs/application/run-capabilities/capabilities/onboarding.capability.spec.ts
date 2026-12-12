import type { UUID } from 'crypto';
import { FeatureFlag } from 'src/config/feature-flag';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/testing/feature-flags.fixtures';
import { PromptSlot } from 'src/domain/runs/application/run-capabilities/run-capability';
import {
  TEST_ORG_ID,
  aCapabilityContext,
  aThread,
  createAssembleToolUseCase,
  sectionsIn,
  toolNames,
} from 'src/domain/runs/testing/run-capability.fixture';
import { ThreadOriginKind } from 'src/domain/threads/domain/thread-origin';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { OnboardingStage } from 'src/iam/onboarding/domain/value-objects/onboarding-stage.enum';
import type { FindOrgByIdUseCase } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.use-case';
import { OnboardingCapability } from './onboarding.capability';

const OTHER_ORG_ID = '44444444-4444-4444-8444-444444444444' as UUID;

describe('OnboardingCapability', () => {
  const profileChat = aThread({
    origin: {
      kind: ThreadOriginKind.ONBOARDING,
      stage: OnboardingStage.PROFILE,
    },
  });
  const firstSkillChat = aThread({
    origin: {
      kind: ThreadOriginKind.ONBOARDING,
      stage: OnboardingStage.FIRST_SKILL,
    },
  });
  const welcomeChat = aThread({
    origin: {
      kind: ThreadOriginKind.ONBOARDING,
      stage: OnboardingStage.WELCOME,
    },
  });
  const withMemory = { memory: true, chatHistory: false };
  const withoutMemory = { memory: false, chatHistory: false };

  const withSkillCreation = {
    reservedToolNames: new Set<string>([ToolType.CREATE_SKILL]),
  };
  const withSkillsAndMarketplace = {
    reservedToolNames: new Set<string>([
      ToolType.CREATE_SKILL,
      ToolType.MARKETPLACE_SEARCH,
    ]),
  };
  const withoutSkillCreation = { reservedToolNames: new Set<string>() };

  function capability(options: { memoryEnabled?: boolean } = {}) {
    const onboarding = new OnboardingCapability(
      createResolveFeatureFlagsUseCase({
        [TEST_ORG_ID]:
          (options.memoryEnabled ?? true) ? [FeatureFlag.Memory] : [],
        [OTHER_ORG_ID]: [FeatureFlag.Memory],
      }),
      {
        execute: jest.fn().mockResolvedValue({ name: 'Stadt Musterstadt' }),
      } as unknown as FindOrgByIdUseCase,
      createAssembleToolUseCase(),
    );
    return {
      contribute: (
        context: Parameters<OnboardingCapability['contribute']>[0],
        state = withSkillCreation,
      ) => onboarding.contribute(context, state),
    };
  }

  it('tells the model to get to know the user, save it to memory and then lead into skills in a profile chat', async () => {
    const contribution = await capability().contribute(
      aCapabilityContext({ thread: profileChat, personalContext: withMemory }),
    );

    expect(toolNames(contribution)).toEqual([ToolType.ASK_USER]);
    const [section] = sectionsIn(contribution, PromptSlot.RESOURCES);
    expect(section).toMatch(/^<onboarding>\n[\s\S]*<\/onboarding>$/);
    expect(section).toMatch(/get to know/);
    expect(section).toMatch(/"personal" and "preferences" with set_memory/);
    expect(section).toMatch(/<user_instructions>[\s\S]*still accurate/);
    expect(section).toMatch(/create_skill/);
  });

  it.each([
    ['welcome', welcomeChat],
    ['profile', profileChat],
  ])(
    "names the user's organization in a %s chat, so the model asks how to address them and what they do there instead of where they work",
    async (_, thread) => {
      const [section] = sectionsIn(
        await capability().contribute(
          aCapabilityContext({ thread, personalContext: withMemory }),
        ),
        PromptSlot.RESOURCES,
      );

      expect(section).toMatch(/"Stadt Musterstadt"/);
      expect(section).toMatch(/don't ask which organization/);
      expect(section).toMatch(/how they would like you to address them/);
    },
  );

  it.each([
    ['welcome', welcomeChat, withMemory],
    ['profile', profileChat, withMemory],
    ['first-skill', firstSkillChat, withoutMemory],
  ])(
    'lets the user answer by picking options in a %s chat',
    async (_, thread, personalContext) => {
      const contribution = await capability().contribute(
        aCapabilityContext({ thread, personalContext }),
      );

      expect(toolNames(contribution)).toEqual([ToolType.ASK_USER]);
      const [section] = sectionsIn(contribution, PromptSlot.RESOURCES);
      expect(section).toMatch(/Ask with ask_user/);
    },
  );

  it('greets a first-time user in a welcome chat and still saves their profile to memory', async () => {
    const [section] = sectionsIn(
      await capability().contribute(
        aCapabilityContext({
          thread: welcomeChat,
          personalContext: withMemory,
        }),
      ),
      PromptSlot.RESOURCES,
    );

    expect(section).toMatch(/first time/);
    expect(section).toMatch(/"personal" and "preferences" with set_memory/);
    expect(section).toMatch(/create_skill/);
  });

  it('keeps a profile chat to the profile when the user may not create skills', async () => {
    const [section] = sectionsIn(
      await capability().contribute(
        aCapabilityContext({
          thread: profileChat,
          personalContext: withMemory,
        }),
        withoutSkillCreation,
      ),
      PromptSlot.RESOURCES,
    );

    expect(section).toMatch(/"personal" and "preferences" with set_memory/);
    expect(section).not.toMatch(/skill/i);
  });

  it('gives a first-skill chat no instructions when the user may not create skills', async () => {
    expect(
      await capability().contribute(
        aCapabilityContext({
          thread: firstSkillChat,
          personalContext: withMemory,
        }),
        withoutSkillCreation,
      ),
    ).toEqual({});
  });

  it.each([
    ['welcome', welcomeChat],
    ['profile', profileChat],
  ])(
    'keeps the profile of a %s chat in the personal instructions when the run has no memory',
    async (_, thread) => {
      const contribution = await capability().contribute(
        aCapabilityContext({ thread, personalContext: withoutMemory }),
      );

      expect(toolNames(contribution)).toEqual([
        ToolType.ASK_USER,
        ToolType.SET_USER_INSTRUCTIONS,
      ]);
      const [section] = sectionsIn(contribution, PromptSlot.RESOURCES);
      expect(section).toMatch(/with set_user_instructions/);
      expect(section).not.toMatch(/set_memory/);
    },
  );

  it('saves no personal instructions from an anonymous run, whose text anonymization does not cover', async () => {
    expect(
      await capability().contribute(
        aCapabilityContext({
          thread: profileChat,
          personalContext: withoutMemory,
          isAnonymous: true,
        }),
      ),
    ).toEqual({});
  });

  it('gives a profile chat no instructions when the model cannot use tools to save the profile', async () => {
    expect(
      await capability().contribute(
        aCapabilityContext({
          thread: profileChat,
          personalContext: withMemory,
          canUseTools: false,
        }),
      ),
    ).toEqual({});
  });

  it('tells the model to create skills with the user in a first-skill chat, without a one-skill limit', async () => {
    const contribution = await capability().contribute(
      aCapabilityContext({
        thread: firstSkillChat,
        personalContext: withoutMemory,
      }),
    );

    expect(toolNames(contribution)).toEqual([ToolType.ASK_USER]);
    const [section] = sectionsIn(contribution, PromptSlot.RESOURCES);
    expect(section).toMatch(/^<onboarding>\n[\s\S]*<\/onboarding>$/);
    expect(section).toMatch(/create_skill/);
    expect(section).not.toMatch(/exactly one/);
  });

  it.each([
    ['welcome', welcomeChat],
    ['profile', profileChat],
    ['first-skill', firstSkillChat],
  ])(
    'points a %s chat to the marketplace only when the run can search it',
    async (_, thread) => {
      const context = aCapabilityContext({
        thread,
        personalContext: withMemory,
      });
      const [searchable] = sectionsIn(
        await capability().contribute(context, withSkillsAndMarketplace),
        PromptSlot.RESOURCES,
      );
      const [unsearchable] = sectionsIn(
        await capability().contribute(context, withSkillCreation),
        PromptSlot.RESOURCES,
      );

      expect(searchable).toMatch(/marketplace_search/);
      expect(unsearchable).toMatch(/create_skill/);
      expect(unsearchable).not.toMatch(/marketplace/i);
    },
  );

  it('gives a first-skill chat no instructions when the model cannot use tools', async () => {
    expect(
      await capability().contribute(
        aCapabilityContext({ thread: firstSkillChat, canUseTools: false }),
      ),
    ).toEqual({});
  });

  it.each([
    ['welcome', welcomeChat],
    ['first-skill', firstSkillChat],
  ])(
    'gives a %s chat no instructions while the org has memory off, even while another org has it on',
    async (_, thread) => {
      expect(
        await capability({ memoryEnabled: false }).contribute(
          aCapabilityContext({ thread, personalContext: withoutMemory }),
        ),
      ).toEqual({});
    },
  );

  it.each([
    ['an ordinary chat', aThread()],
    [
      'a routine thread',
      aThread({ origin: { kind: ThreadOriginKind.ROUTINE, routineId: null } }),
    ],
    [
      'a chat about a notification',
      aThread({
        origin: { kind: ThreadOriginKind.NOTIFICATION, notificationId: null },
      }),
    ],
  ])('adds nothing to %s', async (_, thread) => {
    expect(
      await capability().contribute(
        aCapabilityContext({ thread, personalContext: withMemory }),
      ),
    ).toEqual({});
  });
});
