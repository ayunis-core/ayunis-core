import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum KnowledgeBaseErrorCode {
  KNOWLEDGE_BASE_NOT_FOUND = 'KNOWLEDGE_BASE_NOT_FOUND',
  UNEXPECTED_KNOWLEDGE_BASE_ERROR = 'UNEXPECTED_KNOWLEDGE_BASE_ERROR',
  DOCUMENT_NOT_IN_KNOWLEDGE_BASE = 'DOCUMENT_NOT_IN_KNOWLEDGE_BASE',
  MISSING_FILE = 'MISSING_FILE',
  SOURCE_LIMIT_EXCEEDED = 'SOURCE_LIMIT_EXCEEDED',
  OWNER_CHANGE_NOT_ALLOWED = 'KNOWLEDGE_BASE_OWNER_CHANGE_NOT_ALLOWED',
}

export abstract class KnowledgeBaseError extends ApplicationError {
  constructor(
    message: string,
    code: KnowledgeBaseErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class KnowledgeBaseSourceLimitExceededError extends KnowledgeBaseError {
  constructor(limit: number, metadata?: ErrorMetadata) {
    super(
      `Cannot add more than ${limit} documents to a knowledge base`,
      KnowledgeBaseErrorCode.SOURCE_LIMIT_EXCEEDED,
      409,
      { limit, ...metadata },
    );
  }
}
