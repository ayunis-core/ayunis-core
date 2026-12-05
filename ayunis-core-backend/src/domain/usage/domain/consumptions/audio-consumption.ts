import type { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { Consumption, ConsumptionKind, ConsumptionUnit } from './consumption';

export class AudioConsumption extends Consumption {
  readonly kind = ConsumptionKind.AUDIO;
  readonly unit = ConsumptionUnit.SECONDS;
  public readonly seconds: number;
  public readonly eurPerMinute: number | null;

  constructor(params: {
    providerModel: ProviderModel;
    seconds: number;
    eurPerMinute: number | null;
  }) {
    super(params.providerModel);
    this.seconds = params.seconds;
    this.eurPerMinute = params.eurPerMinute;
  }

  get quantity(): number {
    return this.seconds;
  }

  amounts(): Readonly<Record<string, number>> {
    return { seconds: this.seconds };
  }

  cost(): number | null {
    if (this.eurPerMinute === null) return null;
    return (this.seconds / 60) * this.eurPerMinute;
  }
}
