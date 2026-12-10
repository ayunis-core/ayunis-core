import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { OcrModel } from 'src/domain/models/domain/models/ocr.model';
import {
  ModelNotFoundByIdError,
  UnexpectedModelError,
} from 'src/domain/models/application/models.errors';
import { ModelsRepository } from 'src/domain/models/application/ports/models.repository';
import { ModelPolicyService } from 'src/domain/models/application/services/model-policy.service';
import { UpdateOcrModelCommand } from './update-ocr-model.command';

@Injectable()
export class UpdateOcrModelUseCase {
  private readonly logger = new Logger(UpdateOcrModelUseCase.name);

  constructor(
    private readonly modelsRepository: ModelsRepository,
    private readonly modelPolicy: ModelPolicyService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedModelError)
  async execute(command: UpdateOcrModelCommand): Promise<OcrModel> {
    this.logger.log({ modelId: command.id }, 'Updating OCR model');
    this.modelPolicy.assertSupportedOcrProvider(command.provider);

    const existingModel = await this.modelsRepository.findOneOcr(command.id);
    if (!existingModel) {
      throw new ModelNotFoundByIdError(command.id);
    }

    const model = new OcrModel({
      id: command.id,
      name: command.name,
      provider: command.provider,
      displayName: command.displayName,
      isArchived: command.isArchived,
      createdAt: existingModel.createdAt,
    });
    await this.modelsRepository.save(model);
    return model;
  }
}
