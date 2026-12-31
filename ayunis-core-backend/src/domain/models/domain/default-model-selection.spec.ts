import {
  orderTeamDefaults,
  type DefaultModelSelection,
} from './default-model-selection';
import { LanguageModel } from './models/language.model';
import { PermittedLanguageModel } from './permitted-model.entity';
import { ModelMode } from './value-objects/model-mode.enum';
import { ModelProvider } from './value-objects/model-provider.enum';

const teamModel = (name: string): DefaultModelSelection => ({
  kind: 'model',
  permittedModel: new PermittedLanguageModel({
    orgId: '22222222-2222-2222-2222-222222222222',
    model: new LanguageModel({
      name,
      aliases: [name],
      provider: ModelProvider.MISTRAL,
      displayName: name,
      canStream: true,
      canUseTools: true,
      isReasoning: false,
      canVision: false,
      contextWindowSize: 128_000,
      isArchived: false,
    }),
  }),
});

describe('orderTeamDefaults', () => {
  it('gives a member of several teams the same default whatever order the teams load in', () => {
    const large = teamModel('mistral-large');
    const small = teamModel('mistral-small');
    const max: DefaultModelSelection = { kind: 'mode', mode: ModelMode.MAX };
    const auto: DefaultModelSelection = { kind: 'mode', mode: ModelMode.AUTO };
    const expected = [auto, max, large, small];

    expect(orderTeamDefaults([small, max, large, auto], [])).toEqual(expected);
    expect(orderTeamDefaults([auto, large, max, small], [])).toEqual(expected);
  });
});
