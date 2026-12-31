import type { UUID } from 'crypto';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { personalContextFor } from './personal-context';

const ORG_ID = '22222222-2222-4222-8222-222222222222' as UUID;

describe(personalContextFor.name, () => {
  // `PersonalContextAccessService` skips the flag lookup for anonymous runs,
  // so its own spec would not notice this rule going missing.
  it('gives an anonymous run no personal context although the feature is on and the model allows it', () => {
    expect(
      personalContextFor({
        isAnonymous: true,
        featureEnabled: true,
        profileId: 'chat',
        permit: new PermittedLanguageModel({
          model: {} as LanguageModel,
          orgId: ORG_ID,
          memoryAccess: true,
          chatHistoryAccess: true,
        }),
      }),
    ).toEqual({ memory: false, chatHistory: false });
  });
});
