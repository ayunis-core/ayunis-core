import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { AudioConsumption } from './audio-consumption';
import { PageConsumption } from './page-consumption';
import { TokenConsumption, TokenRate } from './token-consumption';

const providerModel = new ProviderModel(ModelProvider.MISTRAL, 'mistral-ocr');

describe('Consumption cost', () => {
  it('prices tokens per million input and output tokens', () => {
    const consumption = new TokenConsumption({
      providerModel,
      inputTokens: 200,
      outputTokens: 4096,
      rate: new TokenRate(5, 40),
    });

    // 200 / 1M × 5 + 4096 / 1M × 40
    expect(consumption.cost()).toBeCloseTo(0.16484, 9);
    expect(consumption.quantity).toBe(4296);
  });

  it('prices audio per minute, pro rata by the second', () => {
    const consumption = new AudioConsumption({
      providerModel,
      seconds: 90,
      eurPerMinute: 0.006,
    });

    expect(consumption.cost()).toBeCloseTo(0.009, 9);
  });

  it('prices pages per page', () => {
    const consumption = new PageConsumption({
      providerModel,
      pages: 12,
      eurPerPage: 0.001,
    });

    expect(consumption.cost()).toBeCloseTo(0.012, 9);
  });

  it.each([
    new TokenConsumption({
      providerModel,
      inputTokens: 10,
      outputTokens: 5,
      rate: null,
    }),
    new AudioConsumption({ providerModel, seconds: 30, eurPerMinute: null }),
    new PageConsumption({ providerModel, pages: 3, eurPerPage: null }),
  ])('has no cost without a rate (%#)', (consumption) => {
    expect(consumption.cost()).toBeNull();
  });
});
