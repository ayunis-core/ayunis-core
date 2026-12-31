import type { UUID } from 'crypto';
import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';
import { KnowledgeBaseSyncErrorCode } from 'src/domain/knowledge-base-sync/domain/knowledge-base-sync.errors';

/**
 * The provider of the location is switched off for the organization, e.g.
 * connectors (the Connectors feature flag).
 */
export class KnowledgeBaseSyncDisabledError extends ApplicationError {
  constructor() {
    super(
      'Synced locations are not available',
      KnowledgeBaseSyncErrorCode.KNOWLEDGE_BASE_SYNC_DISABLED,
      404,
    );
  }
}

export class SyncedLocationNotFoundError extends ApplicationError {
  constructor(locationId: UUID) {
    super(
      'Synced location not found',
      KnowledgeBaseSyncErrorCode.SYNCED_LOCATION_NOT_FOUND,
      404,
      { locationId },
    );
  }
}

export class SyncedLocationAlreadyExistsError extends ApplicationError {
  constructor(knowledgeBaseId: UUID) {
    super(
      'The knowledge base already syncs this location',
      KnowledgeBaseSyncErrorCode.SYNCED_LOCATION_ALREADY_EXISTS,
      409,
      { knowledgeBaseId },
    );
  }
}

export class UnexpectedKnowledgeBaseSyncError extends ApplicationError {
  constructor(error: Error, metadata?: ErrorMetadata) {
    super(
      error.message,
      KnowledgeBaseSyncErrorCode.UNEXPECTED_KNOWLEDGE_BASE_SYNC_ERROR,
      500,
      { ...metadata, error },
    );
  }
}
