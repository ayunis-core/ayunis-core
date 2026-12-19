import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { GenerateImageToolHandler } from './generate-image-tool.handler';
import { GenerateImageTool } from 'src/domain/tools/domain/tools/generate-image-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { GetPermittedImageGenerationModelUseCase } from 'src/domain/models/application/use-cases/get-permitted-image-generation-model/get-permitted-image-generation-model.use-case';
import { GenerateImageUseCase } from 'src/domain/models/application/use-cases/generate-image/generate-image.use-case';
import { SaveGeneratedImageUseCase } from 'src/domain/threads/application/use-cases/save-generated-image/save-generated-image.use-case';
import { DownloadReferenceImagesUseCase } from 'src/domain/threads/application/use-cases/download-reference-images/download-reference-images.use-case';
import { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import { TokenConsumption } from 'src/domain/usage/domain/consumptions/token-consumption';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { ContextService } from 'src/common/context/services/context.service';
import {
  aPaidCallFixture,
  type PaidCallFixture,
} from 'src/iam/quotas/testing/paid-call.fixtures';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import { UserCreditLimitExceededError } from 'src/iam/credit-limits/application/credit-limits.errors';
import { PermittedImageGenerationModel } from 'src/domain/models/domain/permitted-model.entity';
import { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ImageGenerationResult } from 'src/domain/models/application/ports/image-generation.handler.port';
import { CheckQuotaUseCase } from 'src/iam/quotas/application/use-cases/check-quota/check-quota.use-case';
import { QuotaType } from 'src/iam/quotas/domain/quota-type.enum';
import { QuotaExceededError } from 'src/iam/quotas/application/quotas.errors';
import { ImageContentPolicyViolationError } from 'src/domain/models/application/models.errors';
import {
  GeneratedImageNotFoundError,
  MessageImageNotFoundError,
  UnexpecteThreadError,
  UnsupportedImageContentTypeError,
} from 'src/domain/threads/application/threads.errors';

describe('GenerateImageToolHandler', () => {
  let handler: GenerateImageToolHandler;
  let mockGetPermittedModel: jest.Mocked<GetPermittedImageGenerationModelUseCase>;
  let mockGenerateImage: jest.Mocked<GenerateImageUseCase>;
  let mockSaveGeneratedImage: jest.Mocked<SaveGeneratedImageUseCase>;
  let mockDownloadReferenceImages: jest.Mocked<DownloadReferenceImagesUseCase>;
  let paidCalls: PaidCallFixture;
  let mockContextService: jest.Mocked<ContextService>;
  let mockCheckQuota: jest.Mocked<CheckQuotaUseCase>;

  const mockOrgId = randomUUID();
  const mockThreadId = randomUUID();
  const mockUserId = randomUUID();
  const mockImageId = randomUUID();

  beforeEach(async () => {
    mockGetPermittedModel = { execute: jest.fn() } as any;
    mockGenerateImage = { execute: jest.fn() } as any;
    mockSaveGeneratedImage = { execute: jest.fn() } as any;
    mockDownloadReferenceImages = {
      execute: jest.fn().mockResolvedValue([]),
    } as any;
    paidCalls = aPaidCallFixture();
    mockContextService = { get: jest.fn() } as any;
    mockCheckQuota = { execute: jest.fn().mockResolvedValue(undefined) } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GenerateImageToolHandler,
        ...paidCalls.providers,
        {
          provide: GetPermittedImageGenerationModelUseCase,
          useValue: mockGetPermittedModel,
        },
        {
          provide: GenerateImageUseCase,
          useValue: mockGenerateImage,
        },
        {
          provide: SaveGeneratedImageUseCase,
          useValue: mockSaveGeneratedImage,
        },
        {
          provide: DownloadReferenceImagesUseCase,
          useValue: mockDownloadReferenceImages,
        },
        {
          provide: ContextService,
          useValue: mockContextService,
        },
        {
          provide: CheckQuotaUseCase,
          useValue: mockCheckQuota,
        },
      ],
    }).compile();

    handler = module.get<GenerateImageToolHandler>(GenerateImageToolHandler);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  function setupHappyPath(): void {
    const model = new ImageGenerationModel({
      id: randomUUID(),
      name: 'dall-e-3',
      provider: ModelProvider.AZURE,
      displayName: 'DALL-E 3',
      isArchived: false,
    });

    mockGetPermittedModel.execute.mockResolvedValue(
      new PermittedImageGenerationModel({
        model,
        orgId: mockOrgId,
      }),
    );

    mockGenerateImage.execute.mockResolvedValue(
      new ImageGenerationResult(Buffer.from('fake-image-data'), 'image/png'),
    );

    mockSaveGeneratedImage.execute.mockResolvedValue({ id: mockImageId });
    mockContextService.get.mockReturnValue(mockUserId);
  }

  it('should return the generated image ID as a plain string', async () => {
    setupHappyPath();

    const result = await handler.execute({
      tool: new GenerateImageTool(),
      input: { prompt: 'A sunset over the Alps' },
      context: { orgId: mockOrgId, threadId: mockThreadId, isAnonymous: false },
    });

    expect(result).toBe(mockImageId);
  });

  it('should pass the prompt to GenerateImageUseCase', async () => {
    setupHappyPath();

    await handler.execute({
      tool: new GenerateImageTool(),
      input: { prompt: 'A cat wearing a hat' },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    const command = mockGenerateImage.execute.mock.calls[0][0];
    expect(command.prompt).toBe('A cat wearing a hat');
  });

  it('should pass the requested size to GenerateImageUseCase', async () => {
    setupHappyPath();

    await handler.execute({
      tool: new GenerateImageTool(),
      input: { prompt: 'A wide flow diagram', size: 'landscape' },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    const command = mockGenerateImage.execute.mock.calls[0][0];
    expect(command.size).toBe('landscape');
  });

  it('passes a confirmed transparent background to GenerateImageUseCase', async () => {
    setupHappyPath();

    await handler.execute({
      tool: new GenerateImageTool(),
      input: {
        prompt: 'The word Ostheide in navy lettering',
        background: 'transparent',
      },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    const command = mockGenerateImage.execute.mock.calls[0][0];
    expect(command.background).toBe('transparent');
  });

  it('returns only the image id when transparency was applied', async () => {
    setupHappyPath();
    mockGenerateImage.execute.mockResolvedValue(
      new ImageGenerationResult(
        Buffer.from('fake-image-data'),
        'image/png',
        undefined,
        undefined,
        true,
      ),
    );

    const result = await handler.execute({
      tool: new GenerateImageTool(),
      input: {
        prompt: 'The word Ostheide in navy lettering',
        background: 'transparent',
      },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    expect(result).toBe(mockImageId);
  });

  it('tells the model when transparency was not applied', async () => {
    setupHappyPath();
    mockGenerateImage.execute.mockResolvedValue(
      new ImageGenerationResult(
        Buffer.from('fake-image-data'),
        'image/png',
        undefined,
        undefined,
        false,
      ),
    );

    const result = await handler.execute({
      tool: new GenerateImageTool(),
      input: {
        prompt: 'The word Ostheide in navy lettering',
        background: 'transparent',
      },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    expect(result.startsWith(`${mockImageId}\n`)).toBe(true);
    expect(result).toMatch(/transparency was not applied/i);
  });

  it('asks for confirmation before setting a transparent background', () => {
    const tool = new GenerateImageTool();
    const parameters = tool.parameters as {
      properties: {
        background: { enum: string[]; description: string };
      };
    };
    const background = parameters.properties.background;

    expect(background.enum).toEqual(['transparent']);
    expect(tool.descriptionLong).toMatch(/confirm/i);
    expect(background.description).toMatch(/explicitly/i);
  });

  it('should leave size undefined when not provided', async () => {
    setupHappyPath();

    await handler.execute({
      tool: new GenerateImageTool(),
      input: { prompt: 'A cat wearing a hat' },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    const command = mockGenerateImage.execute.mock.calls[0][0];
    expect(command.size).toBeUndefined();
  });

  it('should reject an invalid size value', async () => {
    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: { prompt: 'A cat', size: 'panoramic' },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(ToolExecutionFailedError);
  });

  it('should pass correct params to SaveGeneratedImageUseCase', async () => {
    setupHappyPath();

    await handler.execute({
      tool: new GenerateImageTool(),
      input: { prompt: 'A mountain landscape' },
      context: {
        orgId: mockOrgId,
        threadId: mockThreadId,
        isAnonymous: true,
      },
    });

    const command = mockSaveGeneratedImage.execute.mock.calls[0][0];
    expect(command.orgId).toBe(mockOrgId);
    expect(command.userId).toBe(mockUserId);
    expect(command.threadId).toBe(mockThreadId);
    expect(command.imageData).toEqual(Buffer.from('fake-image-data'));
    expect(command.contentType).toBe('image/png');
    expect(command.isAnonymous).toBe(true);
  });

  it('should default isAnonymous to false when not provided in context', async () => {
    setupHappyPath();

    await handler.execute({
      tool: new GenerateImageTool(),
      input: { prompt: 'A tree' },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    const command = mockSaveGeneratedImage.execute.mock.calls[0][0];
    expect(command.isAnonymous).toBe(false);
  });

  it('should throw ToolExecutionFailedError when permitted model not found', async () => {
    mockGetPermittedModel.execute.mockRejectedValue(
      new Error('No permitted image generation model found'),
    );

    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: { prompt: 'A sunset' },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(ToolExecutionFailedError);
  });

  it('should throw ToolExecutionFailedError when image generation fails', async () => {
    setupHappyPath();
    mockGenerateImage.execute.mockRejectedValue(
      new Error('Content policy violation'),
    );

    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: { prompt: 'Invalid content' },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(ToolExecutionFailedError);
  });

  it('should expose ApplicationError messages to the LLM and keep their code for the chat', async () => {
    // Provider errors like content-policy rejections carry a user-appropriate
    // message; swallowing it left the model retrying blind until the
    // repeated-failure breaker aborted the run with a generic error (AYC-562).
    setupHappyPath();
    const generationError = new ImageContentPolicyViolationError();
    mockGenerateImage.execute.mockRejectedValue(generationError);

    let caught: unknown;
    try {
      await handler.execute({
        tool: new GenerateImageTool(),
        input: { prompt: 'A comic-style portrait' },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ToolExecutionFailedError);
    const toolError = caught as ToolExecutionFailedError;
    expect(toolError.exposeToLLM).toBe(true);
    expect(toolError.message).toContain(generationError.message);
    expect(toolError.reasonCode).toBe('IMAGE_CONTENT_POLICY_VIOLATION');
  });

  it('should throw ToolExecutionFailedError when save fails', async () => {
    setupHappyPath();
    mockSaveGeneratedImage.execute.mockRejectedValue(
      new Error('Storage unavailable'),
    );

    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: { prompt: 'A valid image' },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(ToolExecutionFailedError);
  });

  it('should throw ToolExecutionFailedError when userId is not in context', async () => {
    setupHappyPath();
    mockContextService.get.mockReturnValue(undefined);

    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: { prompt: 'A sunset' },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(ToolExecutionFailedError);
  });

  it('should throw ToolExecutionFailedError when input validation fails', async () => {
    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: {},
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(ToolExecutionFailedError);
  });

  it('should name the violated parameter in a message the model can act on', async () => {
    // Same plain-language format as every other tool's validation error —
    // raw ajv fragments left models retrying the identical broken call.
    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: {},
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(/missing required parameter 'prompt'/);
  });

  function setupPricedModel(usage?: {
    inputTokens: number;
    outputTokens: number;
  }): ImageGenerationModel {
    const model = new ImageGenerationModel({
      id: randomUUID(),
      name: 'gpt-image-1',
      provider: ModelProvider.AZURE,
      displayName: 'GPT Image 1',
      isArchived: false,
      inputTokenCost: 5,
      outputTokenCost: 40,
    });
    mockGetPermittedModel.execute.mockResolvedValue(
      new PermittedImageGenerationModel({ model, orgId: mockOrgId }),
    );
    mockGenerateImage.execute.mockResolvedValue(
      new ImageGenerationResult(
        Buffer.from('fake-image-data'),
        'image/png',
        undefined,
        usage,
      ),
    );
    mockSaveGeneratedImage.execute.mockResolvedValue({ id: mockImageId });
    mockContextService.get.mockReturnValue(mockUserId);
    return model;
  }

  it('records a priced image generation as chat usage of the user at the model catalog rate', async () => {
    const model = setupPricedModel({ inputTokens: 120, outputTokens: 4096 });

    await handler.execute({
      tool: new GenerateImageTool(),
      input: { prompt: 'A cyberpunk skyline' },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    expect(paidCalls.usage).toHaveBeenCalledWith(
      new CollectUsageCommand({
        organizationId: mockOrgId,
        attribution: Attribution.user(mockUserId),
        category: UsageCategory.CHAT,
        consumption: TokenConsumption.of(model, 120, 4096),
      }),
    );
  });

  it('admits a priced generation before the quota and the provider call, and records it before storing the image', async () => {
    setupPricedModel({ inputTokens: 120, outputTokens: 4096 });
    mockCheckQuota.execute.mockImplementation(async () => {
      paidCalls.steps.push('quota');
    });
    mockGenerateImage.execute.mockImplementation(async () => {
      paidCalls.steps.push('generate');
      return new ImageGenerationResult(
        Buffer.from('fake-image-data'),
        'image/png',
        undefined,
        { inputTokens: 120, outputTokens: 4096 },
      );
    });
    mockSaveGeneratedImage.execute.mockImplementation(async () => {
      paidCalls.steps.push('store');
      return { id: mockImageId };
    });

    await handler.execute({
      tool: new GenerateImageTool(),
      input: { prompt: 'A cyberpunk skyline' },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    expect(paidCalls.steps).toEqual([
      'admit',
      'quota',
      'generate',
      'record',
      'store',
    ]);
  });

  it('does not deliver a priced image whose usage cannot be recorded', async () => {
    setupPricedModel({ inputTokens: 120, outputTokens: 4096 });
    paidCalls.usage.mockRejectedValue(new Error('usage table unavailable'));

    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: { prompt: 'A cyberpunk skyline' },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(ToolExecutionFailedError);

    expect(mockSaveGeneratedImage.execute).not.toHaveBeenCalled();
  });

  it('fails a priced image generation that reports no usage instead of delivering it unbilled', async () => {
    setupPricedModel();

    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: { prompt: 'A cyberpunk skyline' },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(ToolExecutionFailedError);

    expect(mockSaveGeneratedImage.execute).not.toHaveBeenCalled();
    expect(paidCalls.usage).not.toHaveBeenCalled();
  });

  it.each([
    ['org budget', new CreditBudgetExceededError({ orgId: 'org' })],
    ['user credit limit', new UserCreditLimitExceededError({ limit: 10 })],
  ])(
    'refuses a priced image generation with the credit error before the provider call when the %s is exhausted',
    async (_, creditError) => {
      setupPricedModel({ inputTokens: 120, outputTokens: 4096 });
      paidCalls.credits.mockRejectedValue(creditError);

      await expect(
        handler.execute({
          tool: new GenerateImageTool(),
          input: { prompt: 'A cyberpunk skyline' },
          context: { orgId: mockOrgId, threadId: mockThreadId },
        }),
      ).rejects.toBe(creditError);

      expect(paidCalls.credits).toHaveBeenCalledWith({
        orgId: mockOrgId,
        userId: mockUserId,
      });
      expect(mockCheckQuota.execute).not.toHaveBeenCalled();
      expect(mockGenerateImage.execute).not.toHaveBeenCalled();
    },
  );

  it('should not download reference images when none are requested', async () => {
    setupHappyPath();

    await handler.execute({
      tool: new GenerateImageTool(),
      input: { prompt: 'A sunset over the Alps' },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    expect(mockDownloadReferenceImages.execute).not.toHaveBeenCalled();
    const command = mockGenerateImage.execute.mock.calls[0][0];
    expect(command.referenceImages).toBeUndefined();
  });

  it('should pass the referenced uploaded images to the download query', async () => {
    setupHappyPath();
    const messageId = randomUUID();
    const reference = {
      ref: `${randomUUID()}:0`,
      data: Buffer.from('uploaded-scan'),
      contentType: 'image/png',
    };
    mockDownloadReferenceImages.execute.mockResolvedValue([reference]);

    await handler.execute({
      tool: new GenerateImageTool(),
      input: {
        prompt: 'Recreate this scan as a clean diagram',
        reference_uploaded_image_ids: [`${messageId}:0`, `${messageId}:2`],
      },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    const query = mockDownloadReferenceImages.execute.mock.calls[0][0];
    expect(query.threadId).toBe(mockThreadId);
    expect(query.userId).toBe(mockUserId);
    expect(query.uploadedImageRefs).toEqual([
      { messageId, index: 0 },
      { messageId, index: 2 },
    ]);
    expect(query.generatedImageIds).toEqual([]);

    const command = mockGenerateImage.execute.mock.calls[0][0];
    expect(command.referenceImages).toEqual([reference]);
  });

  it('should collapse duplicate uploaded-image refs before downloading', async () => {
    setupHappyPath();
    const messageId = randomUUID();
    mockDownloadReferenceImages.execute.mockResolvedValue([
      {
        ref: `${randomUUID()}:0`,
        data: Buffer.from('uploaded-scan'),
        contentType: 'image/png',
      },
    ]);

    await handler.execute({
      tool: new GenerateImageTool(),
      input: {
        prompt: 'Recreate this scan',
        reference_uploaded_image_ids: [`${messageId}:0`, `${messageId}:0`],
      },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    const query = mockDownloadReferenceImages.execute.mock.calls[0][0];
    expect(query.uploadedImageRefs).toEqual([{ messageId, index: 0 }]);
  });

  it('should pass previously generated images as references by ID', async () => {
    setupHappyPath();
    const generatedId = randomUUID();
    const reference = {
      ref: randomUUID(),
      data: Buffer.from('previously-generated'),
      contentType: 'image/png',
    };
    mockDownloadReferenceImages.execute.mockResolvedValue([reference]);

    await handler.execute({
      tool: new GenerateImageTool(),
      input: {
        prompt: 'Make the dog bigger',
        reference_generated_image_ids: [generatedId],
      },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    const query = mockDownloadReferenceImages.execute.mock.calls[0][0];
    expect(query.uploadedImageRefs).toEqual([]);
    expect(query.generatedImageIds).toEqual([generatedId]);

    const command = mockGenerateImage.execute.mock.calls[0][0];
    expect(command.referenceImages).toEqual([reference]);
  });

  it('should expose an unknown generated image ID to the LLM so it can correct itself', async () => {
    setupHappyPath();
    const unknownId = randomUUID();
    mockDownloadReferenceImages.execute.mockRejectedValue(
      new GeneratedImageNotFoundError(unknownId),
    );

    let caught: unknown;
    try {
      await handler.execute({
        tool: new GenerateImageTool(),
        input: {
          prompt: 'Make the dog bigger',
          reference_generated_image_ids: [unknownId],
        },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ToolExecutionFailedError);
    const toolError = caught as ToolExecutionFailedError;
    expect(toolError.exposeToLLM).toBe(true);
    expect(toolError.message).toContain(unknownId);
    expect(mockGenerateImage.execute).not.toHaveBeenCalled();
    // The model is invited to retry with a corrected ID — that retry must
    // not find its fair-use quota burned by the failed attempt.
    expect(mockCheckQuota.execute).not.toHaveBeenCalled();
  });

  it('should fail visibly when requested references yield no usable image', async () => {
    // All candidates skipped (unsupported type / oversized): degrading to
    // text-only generation would silently ignore the model's explicit ask.
    setupHappyPath();
    mockDownloadReferenceImages.execute.mockResolvedValue([]);

    let caught: unknown;
    try {
      await handler.execute({
        tool: new GenerateImageTool(),
        input: {
          prompt: 'Recreate this scan',
          reference_uploaded_image_ids: [`${randomUUID()}:0`],
        },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ToolExecutionFailedError);
    const toolError = caught as ToolExecutionFailedError;
    expect(toolError.exposeToLLM).toBe(true);
    expect(toolError.message).toMatch(/reference/i);
    expect(mockGenerateImage.execute).not.toHaveBeenCalled();
    expect(mockCheckQuota.execute).not.toHaveBeenCalled();
  });

  it('should expose reference-loading failures to the model without leaking internals', async () => {
    setupHappyPath();
    mockDownloadReferenceImages.execute.mockRejectedValue(
      new UnexpecteThreadError(new Error('S3 bucket unreachable')),
    );

    let caught: unknown;
    try {
      await handler.execute({
        tool: new GenerateImageTool(),
        input: {
          prompt: 'Recreate this scan',
          reference_uploaded_image_ids: [`${randomUUID()}:0`],
        },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ToolExecutionFailedError);
    const toolError = caught as ToolExecutionFailedError;
    expect(toolError.exposeToLLM).toBe(true);
    expect(toolError.message).toMatch(/reference/i);
    expect(toolError.message).not.toContain('S3 bucket unreachable');
    expect(mockCheckQuota.execute).not.toHaveBeenCalled();
  });

  it('should resolve reference images before consuming the quota', async () => {
    setupHappyPath();
    mockDownloadReferenceImages.execute.mockResolvedValue([
      {
        ref: `${randomUUID()}:0`,
        data: Buffer.from('uploaded-scan'),
        contentType: 'image/png',
      },
    ]);

    await handler.execute({
      tool: new GenerateImageTool(),
      input: {
        prompt: 'Recreate this scan',
        reference_uploaded_image_ids: [`${randomUUID()}:0`],
      },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    const referenceOrder =
      mockDownloadReferenceImages.execute.mock.invocationCallOrder[0];
    const quotaOrder = mockCheckQuota.execute.mock.invocationCallOrder[0];
    expect(referenceOrder).toBeLessThan(quotaOrder);
  });

  it('should reject a non-UUID generated image reference', async () => {
    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: {
          prompt: 'Make the dog bigger',
          reference_generated_image_ids: ['not-a-uuid'],
        },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(ToolExecutionFailedError);
  });

  it('should reject more than 16 generated image references', async () => {
    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: {
          prompt: 'A collage',
          reference_generated_image_ids: Array.from({ length: 17 }, () =>
            randomUUID(),
          ),
        },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(ToolExecutionFailedError);
  });

  it.each([
    ['not-a-ref'],
    [`${randomUUID()}`],
    [`${randomUUID()}:`],
    [`${randomUUID()}:one`],
  ])(
    'should reject the malformed uploaded-image ref %s',
    async (malformedRef) => {
      await expect(
        handler.execute({
          tool: new GenerateImageTool(),
          input: {
            prompt: 'Recreate this scan',
            reference_uploaded_image_ids: [malformedRef],
          },
          context: { orgId: mockOrgId, threadId: mockThreadId },
        }),
      ).rejects.toThrow(ToolExecutionFailedError);
    },
  );

  it('should reject more than 16 uploaded image references', async () => {
    await expect(
      handler.execute({
        tool: new GenerateImageTool(),
        input: {
          prompt: 'A collage',
          reference_uploaded_image_ids: Array.from(
            { length: 17 },
            () => `${randomUUID()}:0`,
          ),
        },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      }),
    ).rejects.toThrow(ToolExecutionFailedError);
  });

  it('should expose a combined reference count above 16 without downloading or consuming quota', async () => {
    setupHappyPath();

    let caught: unknown;
    try {
      await handler.execute({
        tool: new GenerateImageTool(),
        input: {
          prompt: 'A collage',
          reference_uploaded_image_ids: Array.from(
            { length: 10 },
            () => `${randomUUID()}:0`,
          ),
          reference_generated_image_ids: Array.from({ length: 7 }, () =>
            randomUUID(),
          ),
        },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ToolExecutionFailedError);
    const toolError = caught as ToolExecutionFailedError;
    expect(toolError.exposeToLLM).toBe(true);
    expect(toolError.message).toContain('16');
    expect(mockDownloadReferenceImages.execute).not.toHaveBeenCalled();
    expect(mockCheckQuota.execute).not.toHaveBeenCalled();
  });

  it('should expose an unknown uploaded-image ref to the LLM so it can correct itself', async () => {
    setupHappyPath();
    const messageId = randomUUID();
    mockDownloadReferenceImages.execute.mockRejectedValue(
      new MessageImageNotFoundError(messageId, 0),
    );

    let caught: unknown;
    try {
      await handler.execute({
        tool: new GenerateImageTool(),
        input: {
          prompt: 'Recreate this scan',
          reference_uploaded_image_ids: [`${messageId}:0`],
        },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ToolExecutionFailedError);
    const toolError = caught as ToolExecutionFailedError;
    expect(toolError.exposeToLLM).toBe(true);
    expect(toolError.message).toContain(messageId);
    expect(toolError.message).toContain('[image ref:');
    expect(mockGenerateImage.execute).not.toHaveBeenCalled();
    expect(mockCheckQuota.execute).not.toHaveBeenCalled();
  });

  it('should expose an unsupported reference content type to the LLM', async () => {
    setupHappyPath();
    mockDownloadReferenceImages.execute.mockRejectedValue(
      new UnsupportedImageContentTypeError('image/gif'),
    );

    let caught: unknown;
    try {
      await handler.execute({
        tool: new GenerateImageTool(),
        input: {
          prompt: 'Recreate this scan',
          reference_uploaded_image_ids: [`${randomUUID()}:0`],
        },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ToolExecutionFailedError);
    const toolError = caught as ToolExecutionFailedError;
    expect(toolError.exposeToLLM).toBe(true);
    expect(toolError.message).toContain('image/gif');
    expect(toolError.message).toMatch(/PNG, JPEG or WebP/);
    expect(mockGenerateImage.execute).not.toHaveBeenCalled();
    expect(mockCheckQuota.execute).not.toHaveBeenCalled();
  });

  it('should check the FAIR_USE_IMAGES quota for the current user', async () => {
    setupHappyPath();

    await handler.execute({
      tool: new GenerateImageTool(),
      input: { prompt: 'A castle' },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    expect(mockCheckQuota.execute).toHaveBeenCalledTimes(1);
    const query = mockCheckQuota.execute.mock.calls[0][0];
    expect(query.userId).toBe(mockUserId);
    expect(query.orgId).toBe(mockOrgId);
    expect(query.quotaType).toBe(QuotaType.FAIR_USE_IMAGES);
  });

  it('should wrap QuotaExceededError as a tool error exposed to the LLM, preserving the message and code', async () => {
    setupHappyPath();
    const quotaError = new QuotaExceededError(
      QuotaType.FAIR_USE_IMAGES,
      50,
      86_400_000,
      3600,
    );
    mockCheckQuota.execute.mockRejectedValue(quotaError);

    let caught: unknown;
    try {
      await handler.execute({
        tool: new GenerateImageTool(),
        input: { prompt: 'A castle' },
        context: { orgId: mockOrgId, threadId: mockThreadId },
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ToolExecutionFailedError);
    const toolError = caught as ToolExecutionFailedError;
    expect(toolError.exposeToLLM).toBe(true);
    expect(toolError.message).toContain(quotaError.message);
    expect(toolError.reasonCode).toBe('QUOTA_EXCEEDED');

    expect(mockGenerateImage.execute).not.toHaveBeenCalled();
    expect(mockSaveGeneratedImage.execute).not.toHaveBeenCalled();
    expect(paidCalls.usage).not.toHaveBeenCalled();
  });

  it('should resolve the permitted model before checking the quota', async () => {
    setupHappyPath();

    await handler.execute({
      tool: new GenerateImageTool(),
      input: { prompt: 'A castle' },
      context: { orgId: mockOrgId, threadId: mockThreadId },
    });

    const permittedOrder =
      mockGetPermittedModel.execute.mock.invocationCallOrder[0];
    const quotaOrder = mockCheckQuota.execute.mock.invocationCallOrder[0];
    const generateOrder = mockGenerateImage.execute.mock.invocationCallOrder[0];

    expect(permittedOrder).toBeLessThan(quotaOrder);
    expect(quotaOrder).toBeLessThan(generateOrder);
  });
});
