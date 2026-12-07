import { describe, expect, it } from 'vitest';
import type { ModelWithConfigResponseDto } from '@ayunis/api-client/schemas';
import { welcomeModelChanges } from './welcome-model-changes';

function model(
  modelId: string,
  permit: { permittedModelId: string; isDefault?: boolean } | null = null,
): ModelWithConfigResponseDto {
  return {
    modelId,
    permittedModelId: permit?.permittedModelId ?? null,
    isPermitted: permit !== null,
    isDefault: permit?.isDefault ?? false,
  } as ModelWithConfigResponseDto;
}

describe('welcomeModelChanges', () => {
  it('permits the picked models that are not available yet and keeps those that are', () => {
    const models = [
      model('sonnet', { permittedModelId: 'permit-sonnet' }),
      model('mistral'),
      model('gpt'),
    ];

    expect(welcomeModelChanges(models, ['sonnet', 'mistral'])).toEqual({
      enable: ['mistral'],
      disable: [],
    });
  });

  it('removes a model sales had enabled once the admin switches it off', () => {
    const models = [
      model('sonnet', { permittedModelId: 'permit-sonnet' }),
      model('mistral', { permittedModelId: 'permit-mistral' }),
    ];

    expect(welcomeModelChanges(models, ['sonnet'])).toEqual({
      enable: [],
      disable: ['permit-mistral'],
    });
  });

  it('never removes the default model, which the backend would refuse', () => {
    const models = [
      model('sonnet', { permittedModelId: 'permit-sonnet', isDefault: true }),
      model('mistral'),
    ];

    expect(welcomeModelChanges(models, ['mistral'])).toEqual({
      enable: ['mistral'],
      disable: [],
    });
  });
});
