import type { UUID } from 'crypto';
import { MessageContentInvalidError } from 'src/domain/messages/application/messages.errors';
import { validateImageUploads } from 'src/domain/messages/application/util/validate-image-uploads.util';

/**
 * Application-layer data structure for image uploads.
 * Contains the raw binary data and metadata needed for image storage.
 */
export interface ImageUploadData {
  readonly buffer: Buffer;
  readonly contentType: string;
  readonly altText?: string;
}

export class CreateUserMessageCommand {
  constructor(
    public readonly threadId: UUID,
    public readonly text?: string,
    public readonly pendingImages: ImageUploadData[] = [],
    public readonly skillInstructions?: string,
    public readonly isNudge = false,
  ) {
    this.validate();
  }

  private validate(): void {
    if (
      !this.text?.trim() &&
      this.pendingImages.length === 0 &&
      !this.skillInstructions?.trim()
    ) {
      throw new MessageContentInvalidError(
        'Message must contain text, at least one image, or skill instructions',
      );
    }
    validateImageUploads(this.pendingImages);
  }
}
