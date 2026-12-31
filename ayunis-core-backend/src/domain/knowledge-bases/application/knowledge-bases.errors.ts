import type { ErrorMetadata } from 'src/common/errors/base.error';
import {
  KnowledgeBaseError,
  KnowledgeBaseErrorCode,
} from 'src/domain/knowledge-bases/domain/knowledge-bases.errors';

export class KnowledgeBaseNotFoundError extends KnowledgeBaseError {
  constructor(knowledgeBaseId: string, metadata?: ErrorMetadata) {
    super(
      `Knowledge base with ID '${knowledgeBaseId}' not found`,
      KnowledgeBaseErrorCode.KNOWLEDGE_BASE_NOT_FOUND,
      404,
      metadata,
    );
  }
}

export class UnexpectedKnowledgeBaseError extends KnowledgeBaseError {
  constructor(cause: Error) {
    super(
      'Unexpected error occurred',
      KnowledgeBaseErrorCode.UNEXPECTED_KNOWLEDGE_BASE_ERROR,
      500,
    );
    this.cause = cause;
  }
}

export class DocumentNotInKnowledgeBaseError extends KnowledgeBaseError {
  constructor(
    documentId: string,
    knowledgeBaseId: string,
    metadata?: ErrorMetadata,
  ) {
    super(
      `Document '${documentId}' not found in knowledge base '${knowledgeBaseId}'`,
      KnowledgeBaseErrorCode.DOCUMENT_NOT_IN_KNOWLEDGE_BASE,
      404,
      metadata,
    );
  }
}

export class MissingFileError extends KnowledgeBaseError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'No file was provided in the request',
      KnowledgeBaseErrorCode.MISSING_FILE,
      400,
      metadata,
    );
  }
}

export class KnowledgeBaseOwnerChangeNotAllowedError extends KnowledgeBaseError {
  constructor(knowledgeBaseId: string) {
    super(
      'Workspace knowledge bases cannot change owner',
      KnowledgeBaseErrorCode.OWNER_CHANGE_NOT_ALLOWED,
      400,
      { knowledgeBaseId },
    );
  }
}
