import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';
import { MEMORY_MAX_ENTRIES_PER_USER } from 'src/domain/memory/domain/memory.constants';
import {
  MemoryError,
  MemoryErrorCode,
} from 'src/domain/memory/domain/memory.errors';

export class MemoryEntryLimitReachedError extends MemoryError {
  constructor() {
    super(
      `Memory is full: at most ${MEMORY_MAX_ENTRIES_PER_USER} entries can be ` +
        `stored. Remove or merge an existing entry before adding a new one.`,
      MemoryErrorCode.MEMORY_ENTRY_LIMIT_REACHED,
      400,
    );
  }
}

export class UnexpectedMemoryError extends ApplicationError {
  constructor(error: Error, metadata?: ErrorMetadata) {
    super(error.message, MemoryErrorCode.UNEXPECTED_MEMORY_ERROR, 500, {
      ...metadata,
      error,
    });
  }
}
