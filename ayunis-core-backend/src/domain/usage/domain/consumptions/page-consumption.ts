import type { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { Consumption, ConsumptionKind, ConsumptionUnit } from './consumption';

export class PageConsumption extends Consumption {
  readonly kind = ConsumptionKind.PAGES;
  readonly unit = ConsumptionUnit.PAGES;
  public readonly pages: number;
  public readonly eurPerPage: number | null;

  constructor(params: {
    providerModel: ProviderModel;
    pages: number;
    eurPerPage: number | null;
  }) {
    super(params.providerModel);
    this.pages = params.pages;
    this.eurPerPage = params.eurPerPage;
  }

  get quantity(): number {
    return this.pages;
  }

  amounts(): Readonly<Record<string, number>> {
    return { pages: this.pages };
  }

  cost(): number | null {
    if (this.eurPerPage === null) return null;
    return this.pages * this.eurPerPage;
  }
}
