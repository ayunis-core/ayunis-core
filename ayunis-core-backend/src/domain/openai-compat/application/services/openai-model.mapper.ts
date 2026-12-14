import { Injectable } from '@nestjs/common';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type {
  OpenAIModelListResponse,
  OpenAIModelObject,
} from 'src/domain/openai-compat/application/models/openai-model.model';

@Injectable()
export class OpenAIModelMapper {
  /**
   * One entry per alias: chat/completions resolves the request's "model"
   * field against the aliases, so every listed id is directly usable there.
   */
  toModelObjects(model: LanguageModel): OpenAIModelObject[] {
    return model.aliases.map((alias) => ({
      id: alias,
      object: 'model',
      created: Math.floor(model.createdAt.getTime() / 1000),
      owned_by: model.provider,
    }));
  }

  toListResponse(models: LanguageModel[]): OpenAIModelListResponse {
    return {
      object: 'list',
      data: models.flatMap((model) => this.toModelObjects(model)),
    };
  }
}
