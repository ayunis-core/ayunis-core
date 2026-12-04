import type { ConsumptionPrices } from 'src/iam/platform-config/domain/consumption-prices';

export class SetConsumptionPricesCommand {
  readonly prices: ConsumptionPrices;

  constructor(params: { prices: ConsumptionPrices }) {
    this.prices = params.prices;
  }
}
