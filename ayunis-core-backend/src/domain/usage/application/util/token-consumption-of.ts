import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import {
  TokenConsumption,
  TokenRate,
} from 'src/domain/usage/domain/consumptions/token-consumption';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';

/** A model priced per million input and output tokens, like a catalog model. */
export interface TokenPricedModel {
  provider: ModelProvider;
  name: string;
  inputTokenCost?: number;
  outputTokenCost?: number;
}

/** The model's token prices; `null` while it has none, so it is not charged. */
export function tokenRateOf(model: TokenPricedModel): TokenRate | null {
  const { inputTokenCost, outputTokenCost } = model;
  return inputTokenCost === undefined || outputTokenCost === undefined
    ? null
    : new TokenRate(inputTokenCost, outputTokenCost);
}

/** The tokens a call of `model` consumed, at the model's token prices. */
export function tokenConsumptionOf(
  model: TokenPricedModel,
  inputTokens: number,
  outputTokens: number,
): TokenConsumption {
  return new TokenConsumption({
    providerModel: new ProviderModel(model.provider, model.name),
    inputTokens,
    outputTokens,
    rate: tokenRateOf(model),
  });
}
