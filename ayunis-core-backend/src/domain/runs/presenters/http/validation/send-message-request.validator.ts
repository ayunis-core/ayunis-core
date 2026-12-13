import { BadRequestException, Injectable } from '@nestjs/common';
import type { SendMessageDto } from 'src/domain/runs/presenters/http/dtos/send-message.dto';
import { MAX_TOTAL_SIZE_BYTES } from 'src/domain/runs/presenters/http/image-upload/image-upload.constants';

// Cross-field rules that DTO decorators cannot express: the "at least one
// input", "decisions alone" and "regenerate alone" rules span body fields and
// uploaded files, and the total-size rule aggregates over all files (multer
// only limits per-file size).
@Injectable()
export class SendMessageRequestValidator {
  validate(dto: SendMessageDto, files: Express.Multer.File[]): void {
    this.requireInput(dto, files);
    this.requireDecisionsAlone(dto, files);
    this.requireRegenerateAlone(dto, files);
    this.validateTotalFileSize(files);
  }

  private requireInput(
    dto: SendMessageDto,
    files: Express.Multer.File[],
  ): void {
    const hasInput =
      Boolean(dto.text?.trim()) ||
      files.length > 0 ||
      Boolean(dto.toolResult) ||
      Boolean(dto.skillId) ||
      Boolean(dto.decisions) ||
      Boolean(dto.regenerate);

    if (!hasInput) {
      throw new BadRequestException(
        'Message must contain text, images, tool result, decisions, skillId, or regenerate',
      );
    }
  }

  private requireDecisionsAlone(
    dto: SendMessageDto,
    files: Express.Multer.File[],
  ): void {
    if (!dto.decisions) return;
    const hasOtherInput =
      Boolean(dto.text?.trim()) ||
      files.length > 0 ||
      Boolean(dto.toolResult) ||
      Boolean(dto.skillId);
    if (hasOtherInput) {
      throw new BadRequestException(
        'Decisions cannot be combined with text, images, tool result, or skillId',
      );
    }
  }

  private requireRegenerateAlone(
    dto: SendMessageDto,
    files: Express.Multer.File[],
  ): void {
    if (!dto.regenerate) return;
    const hasOtherInput =
      Boolean(dto.text?.trim()) ||
      files.length > 0 ||
      Boolean(dto.toolResult) ||
      Boolean(dto.skillId) ||
      Boolean(dto.decisions);
    if (hasOtherInput) {
      throw new BadRequestException(
        'Regenerate cannot be combined with text, images, tool result, skillId, or decisions',
      );
    }
  }

  private validateTotalFileSize(files: Express.Multer.File[]): void {
    const totalSize = files.reduce((sum, file) => sum + file.size, 0);

    if (totalSize > MAX_TOTAL_SIZE_BYTES) {
      throw new BadRequestException(
        `Total file size (${Math.round(totalSize / (1024 * 1024))}MB) exceeds maximum (${MAX_TOTAL_SIZE_BYTES / (1024 * 1024)}MB)`,
      );
    }
  }
}
