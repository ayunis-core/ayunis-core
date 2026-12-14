import { Model } from 'src/domain/models/domain/model.entity';
import { ModelWithConfigResponseDto } from 'src/domain/models/presenters/http/dtos/model-with-config-response.dto';
import { Injectable } from '@nestjs/common';
import type { ManageableModel } from 'src/domain/models/application/models/manageable-model.model';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';

@Injectable()
export class ModelWithConfigResponseDtoMapper {
  private languageModelFields(model: Model) {
    if (!(model instanceof LanguageModel)) {
      return {
        canStream: false,
        isReasoning: false,
        canUseTools: false,
        canVision: false,
        aliases: undefined,
        contextWindowSize: undefined,
        tier: undefined,
        description: undefined,
      };
    }
    return {
      canStream: model.canStream,
      isReasoning: model.isReasoning,
      canUseTools: model.canUseTools,
      canVision: model.canVision,
      aliases: model.aliases,
      contextWindowSize: model.contextWindowSize,
      tier: model.tier,
      description: model.description,
    };
  }

  toDto(manageableModels: ManageableModel[]): ModelWithConfigResponseDto[] {
    return manageableModels.map(({ model, permittedModel, isAvailable }) => ({
      modelId: model.id,
      permittedModelId: permittedModel?.id,
      name: model.name,
      provider: model.provider,
      displayName: model.displayName,
      type: model.type,
      isPermitted: permittedModel !== undefined,
      isAvailable,
      isDefault: permittedModel?.isDefault ?? false,
      anonymousOnly: permittedModel?.anonymousOnly,
      memoryAccess: permittedModel?.memoryAccess,
      chatHistoryAccess: permittedModel?.chatHistoryAccess,
      ...this.languageModelFields(model),
    }));
  }
}
