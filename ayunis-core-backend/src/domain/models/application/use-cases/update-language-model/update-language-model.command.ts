import type { UUID } from 'crypto';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { ModelTier } from 'src/domain/models/domain/value-objects/model-tier.enum';

export class UpdateLanguageModelCommand {
  id: UUID;
  name: string;
  aliases: string[];
  provider: ModelProvider;
  displayName: string;
  isArchived: boolean;
  hasProviderFault?: boolean;
  canStream: boolean;
  canUseTools: boolean;
  isReasoning: boolean;
  canVision: boolean;
  contextWindowSize: number;
  /** Omitted keeps the stored cost; `null` removes it. */
  inputTokenCost?: number | null;
  outputTokenCost?: number | null;
  tier?: ModelTier;
  description?: string;

  constructor(params: {
    id: UUID;
    name: string;
    aliases: string[];
    provider: ModelProvider;
    displayName: string;
    isArchived: boolean;
    hasProviderFault?: boolean;
    canStream: boolean;
    canUseTools: boolean;
    isReasoning: boolean;
    canVision: boolean;
    contextWindowSize: number;
    inputTokenCost?: number | null;
    outputTokenCost?: number | null;
    tier?: ModelTier;
    description?: string;
  }) {
    this.id = params.id;
    this.name = params.name;
    this.aliases = params.aliases;
    this.provider = params.provider;
    this.displayName = params.displayName;
    this.isArchived = params.isArchived;
    this.hasProviderFault = params.hasProviderFault;
    this.canStream = params.canStream;
    this.canUseTools = params.canUseTools;
    this.isReasoning = params.isReasoning;
    this.canVision = params.canVision;
    this.contextWindowSize = params.contextWindowSize;
    this.inputTokenCost = params.inputTokenCost;
    this.outputTokenCost = params.outputTokenCost;
    this.tier = params.tier;
    this.description = params.description;
  }
}
