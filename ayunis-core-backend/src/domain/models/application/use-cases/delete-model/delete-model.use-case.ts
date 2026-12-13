import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  ModelNotFoundByIdError,
  ModelStillPermittedError,
  UnexpectedModelError,
} from 'src/domain/models/application/models.errors';
import { ModelsRepository } from 'src/domain/models/application/ports/models.repository.port';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import { DeleteModelCommand } from './delete-model.command';

@Injectable()
export class DeleteModelUseCase {
  private readonly logger = new Logger(DeleteModelUseCase.name);

  constructor(
    private readonly modelsRepository: ModelsRepository,
    private readonly permittedModelsRepository: PermittedModelsRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedModelError)
  async execute(command: DeleteModelCommand): Promise<void> {
    this.logger.log({ modelId: command.id }, 'Deleting catalog model');

    await this.modelsRepository.withCatalogModelLocked(
      command.id,
      async (existingModel) => {
        if (!existingModel) {
          throw new ModelNotFoundByIdError(command.id);
        }

        const permittedModels =
          await this.permittedModelsRepository.findAllByCatalogModelId(
            command.id,
          );
        if (permittedModels.length > 0) {
          throw new ModelStillPermittedError(command.id);
        }

        await this.modelsRepository.delete(command.id);
      },
    );
  }
}
