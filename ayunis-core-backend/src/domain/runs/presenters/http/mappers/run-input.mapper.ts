import type { RunInput } from 'src/domain/runs/domain/run-input.entity';
import {
  RunRegenerateInput,
  RunUserInput,
  RunToolDecisionsInput,
  RunToolResultInput,
} from 'src/domain/runs/domain/run-input.entity';
import type { SendMessageDto } from 'src/domain/runs/presenters/http/dtos/send-message.dto';
import type { ImageUploadData } from 'src/domain/runs/domain/run-input.entity';
import type { UUID } from 'crypto';
import { uploadedImageFile } from 'src/domain/runs/presenters/http/image-upload/upload-bytes';

export class RunInputMapper {
  /**
   * Converts DTO + uploaded files to RunInput.
   *
   * @param dto - The SendMessageDto from the request body
   * @param files - Array of uploaded files (from @UploadedFiles())
   * @param skillId - Optional skill ID for skill activation
   */
  static toCommand(
    dto: SendMessageDto,
    files: Express.Multer.File[] = [],
    skillId?: UUID,
    releaseUploads?: () => void,
  ): RunInput {
    const pendingImages: ImageUploadData[] = files.map((file, index) => ({
      buffer: uploadedImageFile(file).bytes.take(),
      contentType: file.mimetype,
      altText: dto.imageAltTexts?.[index],
    }));
    if (dto.regenerate) {
      releaseUploads?.();
      return new RunRegenerateInput();
    }
    if (dto.decisions) {
      releaseUploads?.();
      return new RunToolDecisionsInput(
        dto.decisions.map(({ toolCallId, approved, alwaysAllow }) => ({
          toolCallId,
          approved,
          alwaysAllow,
        })),
      );
    }
    if (dto.toolResult) {
      return new RunToolResultInput(
        dto.toolResult.toolId,
        dto.toolResult.toolName,
        dto.toolResult.result,
        pendingImages,
        releaseUploads,
      );
    }

    return new RunUserInput(
      dto.text ?? '',
      pendingImages,
      skillId,
      releaseUploads,
    );
  }
}
