import type { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';

export enum ConsumptionKind {
  TOKENS = 'tokens',
  AUDIO = 'audio',
  PAGES = 'pages',
}

export enum ConsumptionUnit {
  TOKENS = 'tokens',
  SECONDS = 'seconds',
  PAGES = 'pages',
}

/**
 * What a usage entry consumed, from which provider model, at which rate.
 * The caller supplies the rate; without one the consumption has no cost.
 */
export abstract class Consumption {
  abstract readonly kind: ConsumptionKind;
  abstract readonly unit: ConsumptionUnit;

  constructor(public readonly providerModel: ProviderModel) {}

  /** The amount consumed, in `unit`. */
  abstract get quantity(): number;

  /** Every amount the consumption is made of, by name. */
  abstract amounts(): Readonly<Record<string, number>>;

  /** Cost in EUR; `null` without a rate. */
  abstract cost(): number | null;
}
