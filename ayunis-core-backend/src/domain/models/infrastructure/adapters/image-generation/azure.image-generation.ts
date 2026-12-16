import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APIError, AzureOpenAI, toFile } from 'openai';
import type {
  ImageEditParamsNonStreaming,
  ImagesResponse,
} from 'openai/resources/images';
import sharp from 'sharp';
import { contentTypeToExtension } from 'src/common/util/content-type.util';
import {
  ImageGenerationHandler,
  ImageGenerationInput,
  ImageGenerationResult,
  type ReferenceImage,
} from 'src/domain/models/application/ports/image-generation.handler.port';
import {
  ImageContentPolicyViolationError,
  ImageGenerationFailedError,
} from 'src/domain/models/application/models.errors';

const MAX_REFERENCE_JPEG_PIXELS = 64_000_000;
const MAX_NORMALIZED_JPEG_BYTES = 10 * 1024 * 1024;

const VALID_SIZES = ['1024x1024', '1024x1536', '1536x1024', 'auto'] as const;
type ImageSize = (typeof VALID_SIZES)[number];

// Semantic aspect-ratio aliases the LLM tool can request, mapped to the
// dimensions the provider understands. Keeps the model-facing vocabulary
// stable even if provider-specific dimensions change.
const SIZE_ALIASES: Record<string, ImageSize> = {
  auto: 'auto',
  square: '1024x1024',
  landscape: '1536x1024',
  portrait: '1024x1536',
};

// Models whose image-edit endpoint accepts input_fidelity and defaults it to
// 'low'. gpt-image-1-mini rejects the param; gpt-image-2+ always processes
// inputs at high fidelity. Exact match on purpose: an unlisted model merely
// misses the fidelity boost, while a wrongly sent param fails the request.
const INPUT_FIDELITY_MODELS = new Set(['gpt-image-1', 'gpt-image-1.5']);

// Exact match: a model that rejects `background` fails the whole request,
// while an unlisted model simply keeps the API's default background.
// Verified for these Azure deployments, which return a PNG alpha channel.
const TRANSPARENT_BACKGROUND_MODELS = new Set([
  'gpt-image-2',
  'gpt-image-2.5-flare',
]);

function resolveTransparentBackground(
  modelName: string,
  background: string | undefined,
): {
  apiBackground?: 'transparent';
  transparencyApplied?: boolean;
} {
  if (background !== 'transparent') {
    return {};
  }
  if (TRANSPARENT_BACKGROUND_MODELS.has(modelName)) {
    return { apiBackground: 'transparent', transparencyApplied: true };
  }
  return { transparencyApplied: false };
}

const VALID_QUALITIES = ['low', 'medium', 'high', 'auto'] as const;
type ImageQuality = (typeof VALID_QUALITIES)[number];

function resolveSize(value: string): ImageSize | undefined {
  if (value in SIZE_ALIASES) {
    return SIZE_ALIASES[value];
  }
  if ((VALID_SIZES as readonly string[]).includes(value)) {
    return value as ImageSize;
  }
  return undefined;
}

function isValidQuality(value: string): value is ImageQuality {
  return (VALID_QUALITIES as readonly string[]).includes(value);
}

// DALL-E rejects with content_policy_violation, gpt-image models with moderation_blocked.
const CONTENT_POLICY_ERROR_CODES = new Set([
  'content_policy_violation',
  'moderation_blocked',
]);

@Injectable()
export class AzureImageGenerationHandler extends ImageGenerationHandler {
  private readonly logger = new Logger(AzureImageGenerationHandler.name);

  // Keyed by deployment: the SDK only prefixes /deployments/{name} when the
  // client is constructed with `deployment` — for images.edit the body is
  // multipart FormData by the time buildRequest looks for a model name, so a
  // deployment-less client sends edits to a URL Azure 404s on. This handler
  // is a singleton serving every org's model, hence one client per name.
  private readonly clients = new Map<string, AzureOpenAI>();

  constructor(private readonly configService: ConfigService) {
    super();
  }

  private getClient(deploymentName: string): AzureOpenAI {
    let client = this.clients.get(deploymentName);
    if (!client) {
      client = new AzureOpenAI({
        apiKey: this.configService.get('models.azure.apiKey'),
        endpoint: this.configService.get('models.azure.endpoint'),
        apiVersion: this.configService.get('models.azure.imageApiVersion'),
        deployment: deploymentName,
      });
      this.clients.set(deploymentName, client);
    }
    return client;
  }

  private validateParams(input: ImageGenerationInput): {
    size: ImageSize;
    quality: ImageQuality;
  } {
    const size = resolveSize(input.size ?? 'auto');
    if (!size) {
      throw new ImageGenerationFailedError(
        `Unsupported image size '${input.size}'. Supported sizes: ${Object.keys(
          SIZE_ALIASES,
        ).join(', ')}, ${VALID_SIZES.join(', ')}`,
      );
    }

    const quality = input.quality ?? 'auto';
    if (!isValidQuality(quality)) {
      throw new ImageGenerationFailedError(
        `Unsupported image quality '${quality}'. Supported qualities: ${VALID_QUALITIES.join(', ')}`,
      );
    }

    return { size, quality };
  }

  async generate(input: ImageGenerationInput): Promise<ImageGenerationResult> {
    this.logger.log(
      {
        model: input.model.name,
        size: input.size,
        quality: input.quality,
        referenceImageCount: input.referenceImages?.length ?? 0,
      },
      'Generating image',
    );

    const { size, quality } = this.validateParams(input);
    const { apiBackground, transparencyApplied } = resolveTransparentBackground(
      input.model.name,
      input.background,
    );
    const client = this.getClient(input.model.name);

    try {
      const response = input.referenceImages?.length
        ? await this.requestEdit(client, input, size, quality, apiBackground)
        : await client.images.generate({
            model: input.model.name,
            prompt: input.prompt,
            size,
            quality,
            n: 1,
            ...(apiBackground ? { background: apiBackground } : {}),
          });
      return this.buildResult(response, input.model.name, transparencyApplied);
    } catch (error) {
      this.handleGenerationError(error, input.model.name);
    }
  }

  private async requestEdit(
    client: AzureOpenAI,
    input: ImageGenerationInput,
    size: ImageSize,
    quality: ImageQuality,
    apiBackground?: 'transparent',
  ): Promise<ImagesResponse> {
    const image = await this.prepareReferenceImages(
      input.referenceImages ?? [],
    );
    const params: ImageEditParamsNonStreaming = {
      model: input.model.name,
      prompt: input.prompt,
      image,
      size,
      quality,
      n: 1,
      ...(apiBackground ? { background: apiBackground } : {}),
    };
    // Without this, INPUT_FIDELITY_MODELS drop the fine detail (logos,
    // scans) the references exist to preserve.
    if (INPUT_FIDELITY_MODELS.has(input.model.name)) {
      return client.images.edit({ ...params, input_fidelity: 'high' });
    }
    return client.images.edit(params);
  }

  private async prepareReferenceImages(references: ReferenceImage[]) {
    const files = [];
    for (const [index, reference] of references.entries()) {
      // iPhone HDR photos can be MPO JPEGs with an auxiliary gain-map image.
      // Azure rejects that container; encode only its oriented primary image.
      const data =
        reference.contentType === 'image/jpeg'
          ? await this.normalizeJpeg(reference.data)
          : reference.data;
      files.push(
        await toFile(
          data,
          `reference-${index}${contentTypeToExtension(reference.contentType)}`,
          {
            type: reference.contentType,
          },
        ),
      );
    }
    return files;
  }

  private async normalizeJpeg(data: Buffer): Promise<Buffer> {
    const { width = 0, height = 0 } = await sharp(data).metadata();
    if (width * height > MAX_REFERENCE_JPEG_PIXELS) {
      throw new ImageGenerationFailedError(
        'Reference photos must not exceed 64 megapixels. Please upload a smaller photo.',
      );
    }
    const normalized = await sharp(data, {
      limitInputPixels: MAX_REFERENCE_JPEG_PIXELS,
    })
      .rotate()
      .jpeg({ quality: 95 })
      .toBuffer();
    if (normalized.length > MAX_NORMALIZED_JPEG_BYTES) {
      throw new ImageGenerationFailedError(
        'The normalized reference photo exceeds 10 MiB. Please upload a smaller photo.',
      );
    }
    return normalized;
  }

  private buildResult(
    response: ImagesResponse,
    modelName: string,
    transparencyApplied?: boolean,
  ): ImageGenerationResult {
    const imageData = response.data?.[0];
    if (!imageData?.b64_json) {
      throw new ImageGenerationFailedError(
        'No image data returned from Azure OpenAI',
      );
    }

    const imageBuffer = Buffer.from(imageData.b64_json, 'base64');

    const usage = response.usage
      ? {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
          totalTokens: response.usage.total_tokens,
        }
      : undefined;

    this.logger.log(
      {
        model: modelName,
        sizeBytes: imageBuffer.length,
        inputTokens: usage?.inputTokens,
        outputTokens: usage?.outputTokens,
        totalTokens: usage?.totalTokens,
      },
      'Image generated successfully',
    );

    return new ImageGenerationResult(
      imageBuffer,
      'image/png',
      imageData.revised_prompt,
      usage,
      transparencyApplied,
    );
  }

  private handleGenerationError(error: unknown, modelName: string): never {
    if (error instanceof ImageGenerationFailedError) {
      throw error;
    }

    if (error instanceof APIError) {
      const errorCode = String(error.code ?? '');
      this.logger.error(
        {
          status: String(error.status ?? ''),
          code: errorCode,
          message: error.message,
          model: modelName,
        },
        'Azure OpenAI API error during image generation',
      );

      if (CONTENT_POLICY_ERROR_CODES.has(errorCode)) {
        throw new ImageContentPolicyViolationError();
      }

      throw new ImageGenerationFailedError(
        'The image could not be generated due to a service error. Please try again later.',
      );
    }

    this.logger.error(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
        model: modelName,
      },
      'Unexpected error during image generation',
    );

    throw new ImageGenerationFailedError(
      'An unexpected error occurred while generating the image. Please try again later.',
    );
  }
}
