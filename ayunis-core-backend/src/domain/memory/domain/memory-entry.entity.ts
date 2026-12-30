import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import {
  MEMORY_CONTENT_MAX_LENGTH,
  MEMORY_DESCRIPTION_MAX_LENGTH,
  isValidMemoryKey,
} from './memory.constants';
import {
  InvalidMemoryKeyError,
  MemoryContentEmptyError,
  MemoryContentTooLongError,
  MemoryDescriptionTooLongError,
} from './memory.errors';

export class MemoryEntry {
  id: UUID;
  userId: UUID;
  key: string;
  content: string;
  /** One line on when the entry is relevant; shown in the prompt in place of the content. */
  description: string | null;
  createdAt: Date;
  updatedAt: Date;

  constructor(params: {
    id?: UUID;
    userId: UUID;
    key: string;
    content: string;
    description?: string | null;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.userId = params.userId;
    this.key = params.key;
    this.content = params.content;
    this.description = params.description ?? null;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  /** An entry as a user may write it; a blank description means none. */
  static create(params: {
    userId: UUID;
    key: string;
    content: string;
    description?: string | null;
  }): MemoryEntry {
    const { userId, key } = params;
    const content = params.content.trim();
    const description = params.description?.trim() || null;
    if (!isValidMemoryKey(key)) {
      throw new InvalidMemoryKeyError(key);
    }
    // An entry without content would read as missing; removing is a delete.
    if (content.length === 0) {
      throw new MemoryContentEmptyError(key);
    }
    if (content.length > MEMORY_CONTENT_MAX_LENGTH) {
      throw new MemoryContentTooLongError(key, content.length);
    }
    if (description && description.length > MEMORY_DESCRIPTION_MAX_LENGTH) {
      throw new MemoryDescriptionTooLongError(key, description.length);
    }
    return new MemoryEntry({ userId, key, content, description });
  }
}
