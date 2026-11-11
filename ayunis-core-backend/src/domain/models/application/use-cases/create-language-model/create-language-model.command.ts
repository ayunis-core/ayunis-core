import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { ModelTier } from 'src/domain/models/domain/value-objects/model-tier.enum';

export class CreateLanguageModelCommand {
  name: string;
  aliases: string[];
  provider: ModelProvider;
  displayName: string;
  canStream: boolean;
  canUseTools: boolean;
  isReasoning: boolean;
  canVision: boolean;
  contextWindowSize: number;
  isArchived: boolean;
  hasProviderFault: boolean;
  inputTokenCost?: number;
  outputTokenCost?: number;
  tier?: ModelTier;
  description?: string;

  constructor(params: {
    name: string;
    aliases: string[];
    provider: ModelProvider;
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
    this.name = params.name;
    this.aliases = params.aliases;
    this.provider = params.provider;
    this.displayName = params.displayName;
    this.canStream = params.canStream;
    this.canUseTools = params.canUseTools;
    this.isReasoning = params.isReasoning;
    this.canVision = params.canVision;
    this.contextWindowSize = params.contextWindowSize;
    this.isArchived = params.isArchived;
    this.hasProviderFault = params.hasProviderFault ?? false;
    this.inputTokenCost = params.inputTokenCost;
    this.outputTokenCost = params.outputTokenCost;
    this.tier = params.tier;
    this.description = params.description;
  }
}
