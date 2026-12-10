import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DeletePermittedModelCommand } from './delete-permitted-model.command';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository';
import {
  PermittedModelDeletionFailedError,
  CannotDeleteDefaultModelError,
  CannotDeleteLastModelError,
  UnexpectedModelError,
} from 'src/domain/models/application/models.errors';
import { PermittedLanguageModelDeletingEvent } from 'src/domain/models/application/events/permitted-language-model-deleting.event';
import { DeleteUserDefaultModelsByModelIdUseCase } from 'src/domain/models/application/use-cases/delete-user-default-models-by-model-id/delete-user-default-models-by-model-id.use-case';
import { DeleteUserDefaultModelsByModelIdCommand } from 'src/domain/models/application/use-cases/delete-user-default-models-by-model-id/delete-user-default-models-by-model-id.command';
import { GetPermittedModelsUseCase } from 'src/domain/models/application/use-cases/get-permitted-models/get-permitted-models.use-case';
import { GetPermittedModelsQuery } from 'src/domain/models/application/use-cases/get-permitted-models/get-permitted-models.query';
import {
  PermittedEmbeddingModel,
  PermittedImageGenerationModel,
  PermittedOcrModel,
  PermittedLanguageModel,
  PermittedModel,
} from 'src/domain/models/domain/permitted-model.entity';
import { UUID } from 'crypto';
import { ApplicationError } from 'src/common/errors/base.error';
import { Transactional } from '@nestjs-cls/transactional';
import { ContextService } from 'src/common/context/services/context.service';
import {
  getRequiredUserContext,
  isSuperAdmin,
} from 'src/common/context/required-context';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';

@Injectable()
export class DeletePermittedModelUseCase {
  private readonly logger = new Logger(DeletePermittedModelUseCase.name);

  constructor(
    private readonly permittedModelsRepository: PermittedModelsRepository,
    private readonly deleteUserDefaultModelByModelIdUseCase: DeleteUserDefaultModelsByModelIdUseCase,
    private readonly getPermittedModelsUseCase: GetPermittedModelsUseCase,
    private readonly eventEmitter: EventEmitter2,
    private readonly contextService: ContextService,
  ) {}

  @Transactional()
  async execute(command: DeletePermittedModelCommand): Promise<void> {
    this.logger.log(
      {
        modelId: command.permittedModelId,
        orgId: command.orgId,
      },
      'execute',
    );
    try {
      const principal = getRequiredUserContext(this.contextService);
      const isOrgAdmin =
        principal.role === UserRole.ADMIN && principal.orgId === command.orgId;
      if (!isOrgAdmin && !isSuperAdmin(this.contextService)) {
        throw new UnauthorizedAccessError();
      }
      const model = await this.permittedModelsRepository.findOne({
        id: command.permittedModelId,
      });
      if (!model) {
        this.logger.error(
          {
            modelId: command.permittedModelId,
            orgId: command.orgId,
          },
          'Model not found',
        );
        throw new PermittedModelDeletionFailedError('Model not found', {
          modelId: command.permittedModelId,
        });
      }

      // Verify the model belongs to the specified org
      if (model.orgId !== command.orgId) {
        throw new UnauthorizedAccessError();
      }

      return this.routeToDeletion(command, model);
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }
      this.logger.error({ err: error }, 'Error deleting permitted model');
      throw new UnexpectedModelError(
        error instanceof Error ? error : new Error('Unknown error'),
      );
    }
  }

  private async routeToDeletion(
    command: DeletePermittedModelCommand,
    model: PermittedModel,
  ): Promise<void> {
    if (model instanceof PermittedLanguageModel) {
      return this.deletePermittedLanguageModel(command.orgId, model);
    } else if (model instanceof PermittedEmbeddingModel) {
      return this.deletePermittedEmbeddingModel(command.orgId, model);
    } else if (
      model instanceof PermittedImageGenerationModel ||
      model instanceof PermittedOcrModel
    ) {
      return this.deletePermit(command.orgId, model);
    }
    this.logger.error(
      {
        modelId: command.permittedModelId,
        orgId: command.orgId,
      },
      'Model is not a language, embedding, image-generation or OCR model',
    );
    throw new PermittedModelDeletionFailedError(
      'Model is not a language, embedding, image-generation or OCR model',
      {
        modelId: command.permittedModelId,
      },
    );
  }

  private async deletePermittedLanguageModel(
    orgId: UUID,
    model: PermittedLanguageModel,
  ): Promise<void> {
    // Check if the model is the last language model in the organization
    const permittedModels = (
      await this.getPermittedModelsUseCase.execute(
        new GetPermittedModelsQuery(orgId),
      )
    ).filter((m) => m instanceof PermittedLanguageModel);
    if (permittedModels.length === 1 && permittedModels[0].id === model.id) {
      throw new CannotDeleteLastModelError();
    }

    // Check if the model is the default model in the organization
    const modelToDelete = permittedModels.find((m) => m.id === model.id);
    if (!modelToDelete) {
      throw new PermittedModelDeletionFailedError('Model not found', {
        modelId: model.id,
      });
    }
    if (modelToDelete.isDefault) {
      throw new CannotDeleteDefaultModelError(model.id);
    }
    this.logLanguageModelCleanup(model.id);

    // Delete all user default models that reference this model
    await this.deleteUserDefaultModelByModelIdUseCase.execute(
      new DeleteUserDefaultModelsByModelIdCommand(model.id),
    );

    // The user defaults are gone, so what still uses the model falls back
    // to the org default model or the first available model.
    await this.eventEmitter.emitAsync(
      PermittedLanguageModelDeletingEvent.EVENT_NAME,
      new PermittedLanguageModelDeletingEvent(orgId, model.id),
    );

    await this.permittedModelsRepository.delete({
      id: model.id,
      orgId: orgId,
    });
  }

  private logLanguageModelCleanup(modelId: UUID): void {
    this.logger.debug(
      { modelId },
      'Deleting user default models that reference this model',
    );
  }

  // Sources keep their text and index entries: they cannot be searched
  // until another model is permitted, which re-indexes those that need it
  // (sources module, EmbeddingModelPermittedEvent).
  private async deletePermittedEmbeddingModel(
    orgId: UUID,
    model: PermittedEmbeddingModel,
  ): Promise<void> {
    await this.permittedModelsRepository.delete({
      id: model.id,
      orgId: orgId,
    });
  }

  private async deletePermit(
    orgId: UUID,
    model: PermittedImageGenerationModel | PermittedOcrModel,
  ): Promise<void> {
    await this.permittedModelsRepository.delete({
      id: model.id,
      orgId,
    });
  }
}
