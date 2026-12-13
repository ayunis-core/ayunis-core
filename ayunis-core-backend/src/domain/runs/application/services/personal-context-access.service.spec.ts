import type { UUID } from 'crypto';
import { FeatureFlag } from 'src/config/feature-flag';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/testing/feature-flags.fixtures';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { RunProfileInput } from 'src/domain/runs/application/models/run-profiles/run-profile-input.model';
import { TEST_ORG_ID } from 'src/domain/runs/testing/run-capability.fixture';
import { PersonalContextAccessService } from './personal-context-access.service';

const OTHER_ORG_ID = '44444444-4444-4444-8444-444444444444' as UUID;

function permit(access: {
  memoryAccess: boolean;
  chatHistoryAccess: boolean;
}): PermittedLanguageModel {
  return new PermittedLanguageModel({
    model: new LanguageModel({
      name: 'mistral-large',
      aliases: ['mistral-large'],
      displayName: 'Mistral Large',
      provider: ModelProvider.MISTRAL,
      canStream: true,
      canUseTools: true,
      isReasoning: false,
      isArchived: false,
      canVision: false,
      contextWindowSize: 128_000,
    }),
    orgId: TEST_ORG_ID,
    ...access,
  });
}

function resolve(
  options: {
    enabled?: boolean;
    profile?: RunProfileInput;
    isAnonymous?: boolean;
    memoryAccess?: boolean;
    chatHistoryAccess?: boolean;
  } = {},
) {
  const {
    enabled = true,
    profile = { id: 'chat' },
    isAnonymous = false,
    memoryAccess = true,
    chatHistoryAccess = true,
  } = options;
  return new PersonalContextAccessService(
    createResolveFeatureFlagsUseCase({
      [TEST_ORG_ID]: enabled ? [FeatureFlag.Memory] : [],
      [OTHER_ORG_ID]: [FeatureFlag.Memory],
    }),
  ).resolve({
    profile,
    orgId: TEST_ORG_ID,
    isAnonymous,
    permit: permit({ memoryAccess, chatHistoryAccess }),
  });
}

describe('PersonalContextAccessService', () => {
  it.each([
    { memoryAccess: true, chatHistoryAccess: true },
    { memoryAccess: true, chatHistoryAccess: false },
    { memoryAccess: false, chatHistoryAccess: true },
    { memoryAccess: false, chatHistoryAccess: false },
  ])(
    'gives a chat run on a model with memory access $memoryAccess and past-chat access $chatHistoryAccess exactly what its grant allows',
    async (access) => {
      expect(await resolve(access)).toEqual({
        memory: access.memoryAccess,
        chatHistory: access.chatHistoryAccess,
      });
    },
  );

  it('gives an anonymous run no personal context, even on a model that allows it', async () => {
    expect(await resolve({ isAnonymous: true })).toEqual({
      memory: false,
      chatHistory: false,
    });
  });

  it('gives no personal context to a run in an org with memory off, whatever the grant says and even while another org has it on', async () => {
    expect(await resolve({ enabled: false })).toEqual({
      memory: false,
      chatHistory: false,
    });
  });

  it.each<RunProfileInput>([{ id: 'outlook' }, { id: 'excel' }])(
    'gives $id runs the user’s past chats but not memory, which stays with the web app',
    async (profile) => {
      expect(await resolve({ profile })).toEqual({
        memory: false,
        chatHistory: true,
      });
    },
  );

  it('gives routine runs no memory', async () => {
    expect(
      (
        await resolve({
          profile: {
            id: 'routine',
            routine: { name: 'Pressespiegel', internetEnabled: true },
          },
        })
      ).memory,
    ).toBe(false);
  });
});
