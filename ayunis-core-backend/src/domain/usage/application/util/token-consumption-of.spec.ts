import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { TokenRate } from 'src/domain/usage/domain/consumptions/token-consumption';
import { tokenConsumptionOf } from './token-consumption-of';

describe('tokenConsumptionOf', () => {
  const model = { provider: ModelProvider.AZURE, name: 'gpt-5.4' };

  it('rates the tokens at the model prices', () => {
    const consumption = tokenConsumptionOf(
      { ...model, inputTokenCost: 1.25, outputTokenCost: 10 },
      100,
      50,
    );

    expect(consumption.rate).toEqual(new TokenRate(1.25, 10));
  });

  it('leaves a model with only one token price unpriced', () => {
    const consumption = tokenConsumptionOf(
      { ...model, inputTokenCost: 1.25 },
      100,
      50,
    );

    expect(consumption.rate).toBeNull();
    expect(consumption.cost()).toBeNull();
  });
});
