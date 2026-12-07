import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { Model } from 'src/domain/models/domain/model.entity';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import type { ModelTier } from 'src/domain/models/domain/value-objects/model-tier.enum';
import type { UUID } from 'crypto';

export const MAX_CONTEXT_WINDOW_SIZE = 2_147_483_647;

function assertValidContextWindowSize(contextWindowSize: number): void {
  if (
    !Number.isInteger(contextWindowSize) ||
    contextWindowSize < 1 ||
    contextWindowSize > MAX_CONTEXT_WINDOW_SIZE
  ) {
    throw new RangeError('Context window size must be a positive integer');
  }
}

function assertValidAliases(aliases: string[]): void {
  if (aliases.length === 0) {
    throw new RangeError('A language model needs at least one alias');
  }
  if (new Set(aliases).size !== aliases.length) {
    throw new RangeError('Language model aliases must be distinct');
  }
}

export class LanguageModel extends Model {
  /**
   * Stable public names for the OpenAI-compatible API, each usable as
   * `model`. Unlike `name`, they do not change when the provider model is
   * swapped for a newer version; several allow renaming without a cutover.
   */
  public readonly aliases: string[];
  public readonly canStream: boolean;
  public readonly canUseTools: boolean;
  public readonly isReasoning: boolean;
  public readonly canVision: boolean;
  public readonly contextWindowSize: number;
  public readonly hasProviderFault: boolean;
  /** Cost per million input tokens in EUR */
  public readonly inputTokenCost?: number;
  /** Cost per million output tokens in EUR */
  public readonly outputTokenCost?: number;
  /**
   * Fair-use tier label assigned by super admins. Drives quota bucket
   * selection. Optional today; runtime fallback for untiered models is
   * tracked in AYC-109.
   */
  public readonly tier?: ModelTier;
  /** User-facing description maintained by super admins in the model catalog */
  public readonly description?: string;

  constructor(params: {
    id?: UUID;
    name: string;
    aliases: string[];
    provider: ModelProvider;
    createdAt?: Date;
    updatedAt?: Date;
    displayName: string;
    canStream: boolean;
    canUseTools: boolean;
    isReasoning: boolean;
    canVision: boolean;
    contextWindowSize: number;
    isArchived: boolean;
    hasProviderFault?: boolean;
    inputTokenCost?: number;
    outputTokenCost?: number;
    tier?: ModelTier;
    description?: string;
  }) {
    super({ ...params, type: ModelType.LANGUAGE });
    assertValidContextWindowSize(params.contextWindowSize);
    assertValidAliases(params.aliases);
    this.aliases = params.aliases;
    this.canStream = params.canStream;
    this.canUseTools = params.canUseTools;
    this.isReasoning = params.isReasoning;
    this.canVision = params.canVision;
    this.contextWindowSize = params.contextWindowSize;
    this.hasProviderFault = params.hasProviderFault ?? false;
    this.inputTokenCost = params.inputTokenCost;
    this.outputTokenCost = params.outputTokenCost;
    this.tier = params.tier;
    this.description = params.description;
  }

  /**
   * Whether inference with this model can consume credits. Mirrors the cost
   * calculation in usage collection (`CollectUsageUseCase.calculateCost`): a
   * credit cost is only ever incurred when both per-token prices are known and
   * at least one is greater than zero. Free open-source models (e.g. the
   * German-hosted "DE" models) carry no token costs, so this returns false and
   * they stay usable after the org's monthly credit budget is exhausted.
   */
  get consumesCredits(): boolean {
    const { inputTokenCost, outputTokenCost } = this;
    if (inputTokenCost === undefined || outputTokenCost === undefined) {
      return false;
    }
    return inputTokenCost > 0 || outputTokenCost > 0;
  }
}
