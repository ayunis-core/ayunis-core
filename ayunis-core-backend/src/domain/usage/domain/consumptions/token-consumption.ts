import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { Consumption, ConsumptionKind, ConsumptionUnit } from './consumption';

/** A model priced per million input and output tokens, like a catalog model. */
export interface TokenPricedModel {
  provider: ModelProvider;
  name: string;
  inputTokenCost?: number;
  outputTokenCost?: number;
}

export class TokenRate {
  constructor(
    public readonly eurPerMillionInputTokens: number,
    public readonly eurPerMillionOutputTokens: number,
  ) {}

  /** The model's token prices; `null` while it has none, so it is not charged. */
  static of(model: TokenPricedModel): TokenRate | null {
    const { inputTokenCost, outputTokenCost } = model;
    return inputTokenCost === undefined || outputTokenCost === undefined
      ? null
      : new TokenRate(inputTokenCost, outputTokenCost);
  }
}

export class TokenConsumption extends Consumption {
  readonly kind = ConsumptionKind.TOKENS;
  readonly unit = ConsumptionUnit.TOKENS;
  public readonly inputTokens: number;
  public readonly outputTokens: number;
  public readonly rate: TokenRate | null;

  constructor(params: {
    providerModel: ProviderModel;
    inputTokens: number;
    outputTokens: number;
    rate: TokenRate | null;
  }) {
    super(params.providerModel);
    this.inputTokens = params.inputTokens;
    this.outputTokens = params.outputTokens;
    this.rate = params.rate;
  }

  /** The tokens a call of `model` consumed, at the model's token prices. */
  static of(
    model: TokenPricedModel,
    inputTokens: number,
    outputTokens: number,
  ): TokenConsumption {
    return new TokenConsumption({
      providerModel: new ProviderModel(model.provider, model.name),
      inputTokens,
      outputTokens,
      rate: TokenRate.of(model),
    });
  }

  get totalTokens(): number {
    return this.inputTokens + this.outputTokens;
  }

  get quantity(): number {
    return this.totalTokens;
  }

  amounts(): Readonly<Record<string, number>> {
    return {
      inputTokens: this.inputTokens,
      outputTokens: this.outputTokens,
    };
  }

  cost(): number | null {
    if (!this.rate) return null;
    return (
      (this.inputTokens / 1_000_000) * this.rate.eurPerMillionInputTokens +
      (this.outputTokens / 1_000_000) * this.rate.eurPerMillionOutputTokens
    );
  }
}
