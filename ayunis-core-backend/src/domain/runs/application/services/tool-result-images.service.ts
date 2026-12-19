import { Injectable, Logger } from '@nestjs/common';
import { PrepareImagesForInferenceUseCase } from 'src/domain/messages/application/use-cases/prepare-images-for-inference/prepare-images-for-inference.use-case';
import { PrepareImagesForInferenceCommand } from 'src/domain/messages/application/use-cases/prepare-images-for-inference/prepare-images-for-inference.command';
import type { PreparedRun } from 'src/domain/runs/application/models/run-assembly.model';
import type { ToolResultImages } from 'src/domain/runs/application/models/tool-result-images.model';
import {
  RunToolResultInput,
  type RunInput,
} from 'src/domain/runs/domain/run-input.entity';

/**
 * Readies the images of a client tool result for the model. A model without
 * vision gets the text alone, and so does an anonymous chat, because images
 * bypass anonymization.
 */
@Injectable()
export class ToolResultImagesService {
  private readonly logger = new Logger(ToolResultImagesService.name);

  constructor(
    private readonly prepareImagesForInferenceUseCase: PrepareImagesForInferenceUseCase,
  ) {}

  async prepare(
    prepared: Pick<PreparedRun, 'model' | 'isAnonymous'>,
    input: RunInput,
  ): Promise<ToolResultImages | null> {
    if (!(input instanceof RunToolResultInput)) return null;
    const imageCount = input.pendingImages.length;
    if (imageCount === 0) return null;
    if (!prepared.model.canVision || prepared.isAnonymous) {
      this.logger.log(
        {
          imageCount,
          canVision: prepared.model.canVision,
          isAnonymous: prepared.isAnonymous,
        },
        'Dropping tool result images',
      );
      return null;
    }
    const images = await this.prepareImagesForInferenceUseCase.execute(
      new PrepareImagesForInferenceCommand(input.pendingImages),
    );
    return { toolCallId: input.toolId, images };
  }
}
