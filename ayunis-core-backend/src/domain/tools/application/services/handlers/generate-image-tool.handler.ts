import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { GenerateImageTool } from 'src/domain/tools/domain/tools/generate-image-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { GetPermittedImageGenerationModelUseCase } from 'src/domain/models/application/use-cases/get-permitted-image-generation-model/get-permitted-image-generation-model.use-case';
import { GetPermittedImageGenerationModelQuery } from 'src/domain/models/application/use-cases/get-permitted-image-generation-model/get-permitted-image-generation-model.query';
import { GenerateImageUseCase } from 'src/domain/models/application/use-cases/generate-image/generate-image.use-case';
import { GenerateImageCommand } from 'src/domain/models/application/use-cases/generate-image/generate-image.command';
import { SaveGeneratedImageUseCase } from 'src/domain/threads/application/use-cases/save-generated-image/save-generated-image.use-case';
import { SaveGeneratedImageCommand } from 'src/domain/threads/application/use-cases/save-generated-image/save-generated-image.command';
import { DownloadReferenceImagesUseCase } from 'src/domain/threads/application/use-cases/download-reference-images/download-reference-images.use-case';
import type { ReferenceImageDownload } from 'src/domain/threads/application/use-cases/download-reference-images/download-reference-images.use-case';
import {
  DownloadReferenceImagesQuery,
  UploadedImageRef,
} from 'src/domain/threads/application/use-cases/download-reference-images/download-reference-images.query';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { ContextService } from 'src/common/context/services/context.service';
import { ApplicationError } from 'src/common/errors/base.error';
import {
  reportedTokens,
  TokenPricing,
} from 'src/iam/quotas/application/models/call-pricing.model';
import {
  FairUseLimitReachedError,
  isCreditExhaustion,
} from 'src/iam/quotas/application/quotas.errors';
import { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RecordPaidCallCommand } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.command';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';
import { CheckFairUseUseCase } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.use-case';
import { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { FairUseCheckpoint } from 'src/iam/quotas/domain/fair-use-checkpoint';
import type { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import { ImageGenerationFailedError } from 'src/domain/models/application/models.errors';
import {
  GeneratedImageNotFoundError,
  MessageImageNotFoundError,
  UnsupportedImageContentTypeError,
} from 'src/domain/threads/application/threads.errors';

// Provider limit for images.edit; both ref arrays are schema-capped at 16
// individually, so only their combination can exceed it.
const MAX_COMBINED_REFERENCE_IMAGES = 16;

type GenerateImageResult = Awaited<ReturnType<GenerateImageUseCase['execute']>>;
type ValidatedGenerateImageInput = ReturnType<
  GenerateImageTool['validateParams']
>;

interface GenerationRequest {
  model: ImageGenerationModel;
  input: ValidatedGenerateImageInput;
  referenceImages: ReferenceImageDownload[] | undefined;
  orgId: UUID;
  userId: UUID;
}

@Injectable()
export class GenerateImageToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(GenerateImageToolHandler.name);

  constructor(
    private readonly getPermittedImageGenerationModelUseCase: GetPermittedImageGenerationModelUseCase,
    private readonly generateImageUseCase: GenerateImageUseCase,
    private readonly saveGeneratedImageUseCase: SaveGeneratedImageUseCase,
    private readonly downloadReferenceImagesUseCase: DownloadReferenceImagesUseCase,
    private readonly admitPaidCallUseCase: AdmitPaidCallUseCase,
    private readonly recordPaidCallUseCase: RecordPaidCallUseCase,
    private readonly contextService: ContextService,
    private readonly checkFairUseUseCase: CheckFairUseUseCase,
  ) {
    super();
  }

  async execute(params: {
    tool: GenerateImageTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    this.logger.log('Executing generate_image tool');
    try {
      return await this.runGeneration(params);
    } catch (error) {
      this.handleError(error, params.tool.name);
    }
  }

  private async runGeneration(params: {
    tool: GenerateImageTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    const validatedInput = this.validateInput(tool, input);
    const userId = this.requireUserId(tool.name);

    const permittedModel =
      await this.getPermittedImageGenerationModelUseCase.execute(
        new GetPermittedImageGenerationModelQuery({ orgId: context.orgId }),
      );

    // Before the fair-use check: reference failures are exposed to the model
    // for a corrected retry, so they must reach it before a refusal.
    const referenceImages = await this.resolveReferenceImages(
      validatedInput,
      context,
      userId,
      tool.name,
    );

    const result = await this.generateBilled({
      model: permittedModel.model,
      input: validatedInput,
      referenceImages,
      orgId: context.orgId,
      userId,
    });
    return this.persistImage(result, context, userId);
  }

  // The error boundary in handleError would replace the schema violation with
  // its generic message, but the model needs it to correct the call.
  private validateInput(
    tool: GenerateImageTool,
    input: Record<string, unknown>,
  ): ValidatedGenerateImageInput {
    try {
      return tool.validateParams(input);
    } catch (error) {
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message: error instanceof Error ? error.message : 'Invalid input',
        exposeToLLM: true,
      });
    }
  }

  // Recorded before the image is stored, so an image whose usage could not
  // be recorded is never handed out.
  private async generateBilled(
    request: GenerationRequest,
  ): Promise<GenerateImageResult> {
    const billing = {
      organizationId: request.orgId,
      attribution: Attribution.user(request.userId),
      category: UsageCategory.CHAT,
    };
    const pricing = TokenPricing.of(request.model);
    await this.admitPaidCallUseCase.execute(
      new AdmitPaidCallCommand(billing, pricing),
    );
    const result = await this.checkFairUseAndGenerate(request, pricing);
    await this.recordPaidCallUseCase.execute(
      new RecordPaidCallCommand({
        billing,
        pricing,
        quantities: reportedTokens(result.usage ?? {}),
        missingUsage: () =>
          new ImageGenerationFailedError('the image model reported no usage'),
      }),
    );
    return result;
  }

  // After model and reference resolution (their errors trump a refusal) and
  // credit admission, but before the provider call (a refusal must not spend
  // tokens). A generation is work the user starts, so it is refused at the
  // window's amount; a free image model is never refused.
  private async checkFairUseAndGenerate(
    { model, input, referenceImages, orgId, userId }: GenerationRequest,
    pricing: TokenPricing,
  ): Promise<GenerateImageResult> {
    await this.checkFairUseUseCase.execute(
      new CheckFairUseQuery(
        { userId, orgId },
        pricing,
        FairUseCheckpoint.START,
      ),
    );
    return this.generateImageUseCase.execute(
      new GenerateImageCommand({
        model,
        prompt: input.prompt,
        size: input.size,
        background: input.background,
        referenceImages,
      }),
    );
  }

  private async resolveReferenceImages(
    input: ValidatedGenerateImageInput,
    context: ToolExecutionContext,
    userId: UUID,
    toolName: string,
  ): Promise<ReferenceImageDownload[] | undefined> {
    const uploadedImageRefs = this.parseUploadedImageRefs(
      input.reference_uploaded_image_ids ?? [],
    );
    const generatedImageIds = [
      ...new Set(input.reference_generated_image_ids ?? []),
    ] as UUID[];
    if (uploadedImageRefs.length === 0 && generatedImageIds.length === 0) {
      return undefined;
    }
    if (
      uploadedImageRefs.length + generatedImageIds.length >
      MAX_COMBINED_REFERENCE_IMAGES
    ) {
      throw new ToolExecutionFailedError({
        toolName,
        message: `At most ${MAX_COMBINED_REFERENCE_IMAGES} reference images are allowed per generation across uploaded and generated references. Retry with fewer references.`,
        exposeToLLM: true,
      });
    }
    let images: ReferenceImageDownload[];
    try {
      images = await this.downloadReferenceImagesUseCase.execute(
        new DownloadReferenceImagesQuery({
          threadId: context.threadId,
          userId,
          uploadedImageRefs,
          generatedImageIds,
        }),
      );
    } catch (error) {
      throw this.toReferenceResolutionError(error, toolName);
    }
    // Explicitly requested references must never silently degrade into a
    // text-only generation — surface the reason so the model can react.
    if (images.length === 0) {
      throw new ToolExecutionFailedError({
        toolName,
        message:
          'None of the requested reference images could be used. References must be PNG, JPEG or WebP up to 10 MB each. Retry without references or ask the user for a supported image.',
        exposeToLLM: true,
      });
    }
    return images;
  }

  // The '<uuid>:<index>' shape is guaranteed by the tool schema's pattern.
  private parseUploadedImageRefs(refs: string[]): UploadedImageRef[] {
    return [...new Set(refs)].map((ref) => {
      const [messageId, index] = ref.split(':');
      return { messageId: messageId as UUID, index: Number(index) };
    });
  }

  private toReferenceResolutionError(
    error: unknown,
    toolName: string,
  ): ToolExecutionFailedError {
    if (error instanceof GeneratedImageNotFoundError) {
      return new ToolExecutionFailedError({
        toolName,
        message: `${error.message}. Only image IDs previously returned by this tool in this conversation can be used as references.`,
        exposeToLLM: true,
      });
    }
    if (error instanceof MessageImageNotFoundError) {
      return new ToolExecutionFailedError({
        toolName,
        message: `${error.message}. Only refs from '[image ref: …]' labels in this conversation can be used as uploaded-image references.`,
        exposeToLLM: true,
      });
    }
    if (error instanceof UnsupportedImageContentTypeError) {
      return new ToolExecutionFailedError({
        toolName,
        message: `${error.message}. References must be PNG, JPEG or WebP. Retry without that reference or ask the user for a supported image.`,
        exposeToLLM: true,
      });
    }
    this.logger.error({ err: error }, 'Failed to load reference images');
    return new ToolExecutionFailedError({
      toolName,
      message:
        'The reference images could not be loaded. You may retry without references.',
      exposeToLLM: true,
    });
  }

  private requireUserId(toolName: string): UUID {
    const userId = this.contextService.get('userId');
    if (!userId) {
      throw new ToolExecutionFailedError({
        toolName,
        message: 'User context is required for image generation',
        exposeToLLM: false,
      });
    }
    return userId;
  }

  private async persistImage(
    result: GenerateImageResult,
    context: ToolExecutionContext,
    userId: UUID,
  ): Promise<string> {
    const { id } = await this.saveGeneratedImageUseCase.execute(
      new SaveGeneratedImageCommand({
        orgId: context.orgId,
        userId,
        threadId: context.threadId,
        imageData: result.imageData,
        contentType: result.contentType,
        isAnonymous: context.isAnonymous ?? false,
      }),
    );
    return this.formatToolResult(id, result.transparencyApplied);
  }

  private formatToolResult(id: string, transparencyApplied?: boolean): string {
    if (transparencyApplied !== false) {
      return id;
    }
    return `${id}\nTransparency was not applied because this image model does not support transparent backgrounds. The image was generated with the default background. Tell the user, and use only the image ID above when referring to this image.`;
  }

  private handleError(error: unknown, toolName: string): never {
    // A credit refusal stays itself so the run ends with the credit error
    // the chat shows for every other refused paid call. A fair-use refusal
    // stays itself so the run can show the user its notice next to the tool
    // error the model gets.
    if (
      error instanceof ToolExecutionFailedError ||
      error instanceof FairUseLimitReachedError ||
      isCreditExhaustion(error)
    ) {
      throw error;
    }
    this.logger.error({ err: error }, 'Failed to execute generate_image tool');
    // ApplicationError messages (quota, content policy, provider outage) are
    // curated for end users — expose them so the model can explain the
    // failure instead of retrying blind into the repeated-failure breaker
    // (AYC-562). A raw rethrow would reach the LLM as "unknown error".
    if (error instanceof ApplicationError) {
      throw new ToolExecutionFailedError({
        toolName,
        message: error.message,
        reasonCode: error.code,
        exposeToLLM: true,
      });
    }
    throw new ToolExecutionFailedError({
      toolName,
      message: 'Image generation failed. Please try again.',
      exposeToLLM: true,
    });
  }
}
