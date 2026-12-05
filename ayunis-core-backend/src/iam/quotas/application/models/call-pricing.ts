import {
  tokenConsumptionOf,
  tokenRateOf,
  type TokenPricedModel,
} from 'src/domain/usage/application/util/token-consumption-of';
import { AudioConsumption } from 'src/domain/usage/domain/consumptions/audio-consumption';
import type { Consumption } from 'src/domain/usage/domain/consumptions/consumption';
import { PageConsumption } from 'src/domain/usage/domain/consumptions/page-consumption';
import type { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';

export interface TokenQuantities {
  inputTokens: number;
  outputTokens: number;
}

export interface AudioQuantities {
  providerModel: ProviderModel;
  seconds: number;
}

export interface PageQuantities {
  providerModel: ProviderModel;
  pages: number;
}

/**
 * The price of a call: whether it costs credits, which decides whether it is
 * admitted against budgets and limits and whether it must report usage, and
 * the consumption its reported quantities amount to.
 */
export abstract class CallPricing<Quantities> {
  abstract get isPaid(): boolean;
  abstract consumptionOf(quantities: Quantities): Consumption;
}

/** A catalog model at its token prices; without both prices it is free. */
export class TokenPricing extends CallPricing<TokenQuantities> {
  private constructor(
    private readonly model: TokenPricedModel,
    private readonly consumesOutputTokens: boolean,
  ) {
    super();
  }

  /** A language or image generation model, which consumes input and output tokens. */
  static of(model: TokenPricedModel): TokenPricing {
    return new TokenPricing(model, true);
  }

  /** An embedding model, whose calls consume input tokens only. */
  static inputOnly(model: TokenPricedModel): TokenPricing {
    return new TokenPricing(model, false);
  }

  get isPaid(): boolean {
    const rate = tokenRateOf(this.model);
    if (!rate) return false;
    return (
      rate.eurPerMillionInputTokens > 0 ||
      (this.consumesOutputTokens && rate.eurPerMillionOutputTokens > 0)
    );
  }

  consumptionOf({ inputTokens, outputTokens }: TokenQuantities): Consumption {
    return tokenConsumptionOf(this.model, inputTokens, outputTokens);
  }
}

/** A unit price from platform config; `null` while none is set, so the call is free. */
abstract class UnitPricing<Quantities> extends CallPricing<Quantities> {
  constructor(protected readonly price: number | null) {
    super();
  }

  get isPaid(): boolean {
    return this.price !== null && this.price > 0;
  }
}

/** A transcription at its platform price per audio minute. */
export class AudioPricing extends UnitPricing<AudioQuantities> {
  consumptionOf({ providerModel, seconds }: AudioQuantities): Consumption {
    return new AudioConsumption({
      providerModel,
      seconds,
      eurPerMinute: this.price,
    });
  }
}

/** An OCR call at its platform price per page. */
export class PagePricing extends UnitPricing<PageQuantities> {
  consumptionOf({ providerModel, pages }: PageQuantities): Consumption {
    return new PageConsumption({
      providerModel,
      pages,
      eurPerPage: this.price,
    });
  }
}

/** The tokens a model call reported; `null` when it reported none. */
export function reportedTokens(usage: {
  inputTokens?: number;
  outputTokens?: number;
}): TokenQuantities | null {
  if (usage.inputTokens === undefined && usage.outputTokens === undefined)
    return null;
  return {
    inputTokens: usage.inputTokens ?? 0,
    outputTokens: usage.outputTokens ?? 0,
  };
}
