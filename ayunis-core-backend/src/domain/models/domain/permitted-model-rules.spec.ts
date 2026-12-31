import type { UUID } from 'crypto';
import {
  CannotDeleteDefaultModelError,
  CannotDeleteLastModelError,
} from './models.errors';
import { ImageGenerationModel } from './models/image-generation.model';
import { LanguageModel } from './models/language.model';
import {
  PermittedLanguageModel,
  PermittedModel,
} from './permitted-model.entity';
import {
  assertRemovableFromOrg,
  singularModelType,
} from './permitted-model-rules';
import { ModelProvider } from './value-objects/model-provider.enum';
import { ModelType } from './value-objects/model-type.enum';
import { PermittedModelScope } from './value-objects/permitted-model-scope.enum';

const orgId = '22222222-2222-2222-2222-222222222222' as UUID;
const teamId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' as UUID;

const languagePermit = (name: string, isDefault = false) =>
  new PermittedLanguageModel({
    orgId,
    isDefault,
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
  });

describe('assertRemovableFromOrg', () => {
  const large = languagePermit('mistral-large', true);
  const small = languagePermit('mistral-small');

  it('keeps an org from losing its last language model', () => {
    expect(() => assertRemovableFromOrg(small, [small])).toThrow(
      CannotDeleteLastModelError,
    );
  });

  it('keeps an org from losing its default model', () => {
    expect(() => assertRemovableFromOrg(large, [large, small])).toThrow(
      CannotDeleteDefaultModelError,
    );
    expect(() => assertRemovableFromOrg(small, [large, small])).not.toThrow();
  });
});

describe('singularModelType', () => {
  it('does not let the image model of an org block a team grant', () => {
    const model = new ImageGenerationModel({
      name: 'gpt-image-2',
      provider: ModelProvider.AZURE,
      displayName: 'GPT Image 2',
      isArchived: false,
    });
    const scope = PermittedModelScope.TEAM;

    expect(singularModelType(new PermittedModel({ model, orgId }))).toBe(
      ModelType.IMAGE_GENERATION,
    );
    expect(
      singularModelType(
        new PermittedModel({ model, orgId, scope, scopeId: teamId }),
      ),
    ).toBeNull();
  });
});
