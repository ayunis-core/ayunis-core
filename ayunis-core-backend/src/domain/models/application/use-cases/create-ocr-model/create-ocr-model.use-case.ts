import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { OcrModel } from 'src/domain/models/domain/models/ocr.model';
import { ModelsRepository } from 'src/domain/models/application/ports/models.repository';
import {
  ModelAlreadyExistsError,
  UnexpectedModelError,
} from 'src/domain/models/application/models.errors';
import { ModelPolicyService } from 'src/domain/models/application/services/model-policy.service';
import { CreateOcrModelCommand } from './create-ocr-model.command';

@Injectable()
export class CreateOcrModelUseCase {
  private readonly logger = new Logger(CreateOcrModelUseCase.name);

  constructor(
    private readonly modelsRepository: ModelsRepository,
    private readonly modelPolicy: ModelPolicyService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedModelError)
  async execute(command: CreateOcrModelCommand): Promise<OcrModel> {
    this.logger.log(
      { name: command.name, provider: command.provider },
      'Creating OCR model',
    );
    this.modelPolicy.assertSupportedOcrProvider(command.provider);

    const existingModel = await this.modelsRepository.findOne({
      name: command.name,
      provider: command.provider,
    });
    if (existingModel) {
      throw new ModelAlreadyExistsError(command.name, command.provider);
    }

    const model = new OcrModel({
      name: command.name,
      provider: command.provider,
      displayName: command.displayName,
      isArchived: command.isArchived,
    });
    await this.modelsRepository.save(model);
    return model;
  }
}
