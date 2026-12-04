import type { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { Consumption, ConsumptionKind, ConsumptionUnit } from './consumption';

export class TokenRate {
  constructor(
    public readonly eurPerMillionInputTokens: number,
    public readonly eurPerMillionOutputTokens: number,
  ) {}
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
