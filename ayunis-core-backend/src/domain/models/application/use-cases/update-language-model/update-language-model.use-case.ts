import { UpdateLanguageModelCommand } from './update-language-model.command';
import { ModelsRepository } from 'src/domain/models/application/ports/models.repository';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { Model } from 'src/domain/models/domain/model.entity';
import {
  ModelAlreadyExistsError,
  ModelNotFoundByIdError,
  UnexpectedModelError,
} from 'src/domain/models/application/models.errors';
import { resolveTokenCosts } from 'src/domain/models/application/helpers/resolve-token-costs.helper';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { Injectable, Logger } from '@nestjs/common';
import { ClearDefaultsByCatalogModelIdUseCase } from 'src/domain/models/application/use-cases/clear-defaults-by-catalog-model-id/clear-defaults-by-catalog-model-id.use-case';
import { ClearDefaultsByCatalogModelIdCommand } from 'src/domain/models/application/use-cases/clear-defaults-by-catalog-model-id/clear-defaults-by-catalog-model-id.command';

@Injectable()
export class UpdateLanguageModelUseCase {
  private readonly logger = new Logger(UpdateLanguageModelUseCase.name);

  constructor(
    private readonly modelsRepository: ModelsRepository,
    private readonly clearDefaultsUseCase: ClearDefaultsByCatalogModelIdUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedModelError)
  async execute(command: UpdateLanguageModelCommand): Promise<LanguageModel> {
    this.logger.log({ modelId: command.id }, 'Updating language model');

    const existingModel = await this.modelsRepository.findOne({
      id: command.id,
    });
    if (!existingModel) {
      throw new ModelNotFoundByIdError(command.id);
    }

    const modelWithSameKey = await this.modelsRepository.findOne({
      name: command.name,
      provider: command.provider,
    });
    if (modelWithSameKey && modelWithSameKey.id !== command.id) {
      throw new ModelAlreadyExistsError(command.name, command.provider);
    }

    const isBeingArchived = !existingModel.isArchived && command.isArchived;
    const model = this.createModel(command, existingModel);
    await this.modelsRepository.save(model);

    if (isBeingArchived) {
      this.logger.log(
        {
          modelId: command.id,
        },
        'Model is being archived, clearing defaults',
      );
      await this.clearDefaultsUseCase.execute(
        new ClearDefaultsByCatalogModelIdCommand(command.id),
      );
    }

    return model;
  }

  private createModel(
    command: UpdateLanguageModelCommand,
    existingModel: Model,
  ): LanguageModel {
    const storedModel =
      existingModel instanceof LanguageModel ? existingModel : undefined;
    return new LanguageModel({
      id: command.id,
      createdAt: existingModel.createdAt,
      name: command.name,
      aliases: command.aliases,
      provider: command.provider,
      displayName: command.displayName,
      isArchived: command.isArchived,
      canStream: command.canStream,
      canUseTools: command.canUseTools,
      isReasoning: command.isReasoning,
      canVision: command.canVision,
      contextWindowSize: command.contextWindowSize,
      hasProviderFault:
        command.hasProviderFault ?? storedModel?.hasProviderFault ?? false,
      ...resolveTokenCosts(command, storedModel ?? {}),
      tier: command.tier,
      description: command.description,
    });
  }
}
