import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';
import {
  MessageError,
  MessageErrorCode,
} from 'src/domain/messages/domain/messages.errors';

/**
 * Error thrown when message is too long
 */
export class MessageTooLongError extends MessageError {
  constructor(length: number, maxLength: number, metadata?: ErrorMetadata) {
    super(
      `Message exceeds maximum length: ${length} > ${maxLength}`,
      MessageErrorCode.MESSAGE_TOO_LONG,
      400,
      metadata,
    );
  }
}

export class MessageNotEditableError extends MessageError {
  constructor(messageId: string) {
    super(
      'Only text the user wrote can be edited',
      MessageErrorCode.MESSAGE_NOT_EDITABLE,
      400,
      { messageId },
    );
  }
}

export class MessageThreadMissingError extends Error {
  constructor(readonly threadId: string) {
    super(`Message parent thread '${threadId}' no longer exists`);
    this.name = MessageThreadMissingError.name;
  }
}

export class MessageCreationError extends ApplicationError {
  constructor(messageType: string, error: Error, metadata?: ErrorMetadata) {
    super(
      `Failed to create ${messageType} message: ${error.message}`,
      'MESSAGE_CREATION_FAILED',
      500,
      {
        messageType,
        originalError: error.message,
        ...metadata,
      },
    );
  }
}

export class UnexpectedMessageError extends ApplicationError {
  constructor(error: Error, metadata?: ErrorMetadata) {
    super(error.message, 'UNEXPECTED_MESSAGE_ERROR', 500, {
      ...metadata,
      error,
    });
  }
}

export class UnexpectedToolResultMessageError extends MessageCreationError {
  constructor(error: Error) {
    super('tool', error);
  }
}

export class UnexpectedMessageEditError extends ApplicationError {
  constructor(error: Error) {
    super('Failed to edit message', 'MESSAGE_EDIT_FAILED', 500, {
      originalError: error.message,
    });
  }
}

export class UnexpectedMessageDeletionError extends ApplicationError {
  constructor(error: Error) {
    super('Failed to delete messages', 'MESSAGE_DELETION_FAILED', 500, {
      originalError: error.message,
    });
  }
}

export class MessageNotFoundError extends ApplicationError {
  constructor(messageId: string, metadata?: ErrorMetadata) {
    super(
      `Message with ID '${messageId}' not found`,
      'MESSAGE_NOT_FOUND',
      404,
      {
        messageId,
        ...metadata,
      },
    );
  }
}

export class ThreadMessagesError extends ApplicationError {
  constructor(threadId: string, error: Error, metadata?: ErrorMetadata) {
    super(
      `Failed to process messages for thread '${threadId}': ${error.message}`,
      'THREAD_MESSAGES_ERROR',
      500,
      {
        threadId,
        originalError: error.message,
        ...metadata,
      },
    );
  }
}
