import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

/**
 * Error codes specific to the Messages domain
 */
export enum MessageErrorCode {
  MESSAGE_CONTENT_INVALID = 'MESSAGE_CONTENT_INVALID',
  MESSAGE_TOO_LONG = 'MESSAGE_TOO_LONG',
  MESSAGE_NOT_EDITABLE = 'MESSAGE_NOT_EDITABLE',
}

/**
 * Base message error that all message-specific errors should extend
 */
export abstract class MessageError extends ApplicationError {
  constructor(
    message: string,
    code: MessageErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

/**
 * Error thrown when message content is invalid
 */
export class MessageContentInvalidError extends MessageError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Message content is invalid: ${reason}`,
      MessageErrorCode.MESSAGE_CONTENT_INVALID,
      400,
      metadata,
    );
  }
}
