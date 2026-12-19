import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { ContextService } from 'src/common/context/services/context.service';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import type { DeckImagesParameter } from 'src/domain/tools/domain/tools/deck-image-params';
import type { ArtifactImageBinding } from 'src/domain/artifacts/application/models/artifact-image-binding.model';
import { ARTIFACT_IMAGE_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';
import { DownloadReferenceImagesUseCase } from 'src/domain/threads/application/use-cases/download-reference-images/download-reference-images.use-case';
import type { ReferenceImageDownload } from 'src/domain/threads/application/use-cases/download-reference-images/download-reference-images.use-case';
import {
  DownloadReferenceImagesQuery,
  type UploadedImageRef,
} from 'src/domain/threads/application/use-cases/download-reference-images/download-reference-images.query';
import {
  GeneratedImageNotFoundError,
  MessageImageNotFoundError,
  UnsupportedImageContentTypeError,
} from 'src/domain/threads/application/threads.errors';

type ImageRef =
  | { readonly kind: 'generated'; readonly key: string; readonly id: UUID }
  | {
      readonly kind: 'uploaded';
      readonly key: string;
      readonly upload: UploadedImageRef;
    };

/**
 * Turns the `images` parameter of the deck tools into bindings with the
 * images' bytes. The images are read through the threads module, so only
 * images of this conversation can be bound, by the same refs generate_image
 * accepts.
 */
@Injectable()
export class DeckImageBindingsService {
  private readonly logger = new Logger(DeckImageBindingsService.name);

  constructor(
    private readonly downloadReferenceImagesUseCase: DownloadReferenceImagesUseCase,
    private readonly contextService: ContextService,
  ) {}

  async resolve(params: {
    toolName: string;
    threadId: UUID;
    images: DeckImagesParameter | undefined;
  }): Promise<ArtifactImageBinding[] | undefined> {
    const { toolName, images } = params;
    if (!images || images.length === 0) return undefined;
    const refs = images.map((image) => parseRef(image.image_ref));
    const downloads = await this.download(toolName, params.threadId, refs);
    const byRef = new Map(
      downloads.map((download) => [download.ref, download]),
    );
    return images.map((image, index) => {
      const download = byRef.get(refs[index].key);
      if (!download) {
        throw new ToolExecutionFailedError({
          toolName,
          message: `Image "${image.name}" (${image.image_ref}) is larger than ${ARTIFACT_IMAGE_LIMITS.maxBytes / (1024 * 1024)} MB, the limit for one image. Leave it out or ask the user for a smaller version.`,
          exposeToLLM: true,
        });
      }
      return {
        name: image.name,
        data: download.data,
        contentType: download.contentType,
      };
    });
  }

  private async download(
    toolName: string,
    threadId: UUID,
    refs: readonly ImageRef[],
  ): Promise<ReferenceImageDownload[]> {
    const unique = [...new Map(refs.map((ref) => [ref.key, ref])).values()];
    try {
      return await this.downloadReferenceImagesUseCase.execute(
        new DownloadReferenceImagesQuery({
          threadId,
          userId: this.requireUserId(toolName),
          uploadedImageRefs: unique.flatMap((ref) =>
            ref.kind === 'uploaded' ? [ref.upload] : [],
          ),
          generatedImageIds: unique.flatMap((ref) =>
            ref.kind === 'generated' ? [ref.id] : [],
          ),
        }),
      );
    } catch (error) {
      throw this.toToolError(error, toolName);
    }
  }

  private toToolError(
    error: unknown,
    toolName: string,
  ): ToolExecutionFailedError {
    if (error instanceof ToolExecutionFailedError) return error;
    let message: string | null = null;
    if (error instanceof GeneratedImageNotFoundError) {
      message = `${error.message}. Only image IDs generate_image returned in this conversation can be bound.`;
    } else if (error instanceof MessageImageNotFoundError) {
      message = `${error.message}. Only refs from '[image ref: …]' labels in this conversation can be bound.`;
    } else if (error instanceof UnsupportedImageContentTypeError) {
      message = `${error.message}. Only PNG, JPEG or WebP images can be shown on slides.`;
    }
    if (message === null) {
      this.logger.error({ err: error }, 'Failed to read images for a deck');
      message =
        'The images could not be read. You may retry, or create the deck without them.';
    }
    return new ToolExecutionFailedError({
      toolName,
      message,
      exposeToLLM: true,
    });
  }

  private requireUserId(toolName: string): UUID {
    const userId = this.contextService.get('userId');
    if (!userId) {
      throw new ToolExecutionFailedError({
        toolName,
        message: 'User context is required to bind images',
        exposeToLLM: false,
      });
    }
    return userId;
  }
}

// The '<uuid>' or '<uuid>:<index>' shape is guaranteed by the tool schema's
// pattern. The key is written as the threads module writes refs back.
function parseRef(ref: string): ImageRef {
  const separator = ref.indexOf(':');
  if (separator === -1) {
    return { kind: 'generated', key: ref, id: ref as UUID };
  }
  const messageId = ref.slice(0, separator) as UUID;
  const index = Number(ref.slice(separator + 1));
  return {
    kind: 'uploaded',
    key: `${messageId}:${index}`,
    upload: { messageId, index },
  };
}

/** One line for the tool result; never the bytes. */
export function describeImageBindings(
  bindings: readonly ArtifactImageBinding[] | undefined,
  removals: readonly string[] | undefined,
): string {
  const lines: string[] = [];
  if (bindings && bindings.length > 0) {
    lines.push(
      `Bound images: ${bindings.map((binding) => binding.name).join(', ')}.`,
    );
  }
  if (removals && removals.length > 0) {
    lines.push(`Removed images: ${removals.join(', ')}.`);
  }
  return lines.length > 0 ? ` ${lines.join(' ')}` : '';
}
