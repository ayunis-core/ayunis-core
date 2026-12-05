import type { UUID } from 'crypto';

/**
 * Emitted before a catalog embedding model's name or dimensions change.
 * Stored vectors carry no model identity, so after such a change searches
 * would match them against vectors of a different model and silently find
 * nothing. Modules that store vectors of the model call
 * {@link reportVectorsInUse}, which rejects the change.
 */
export class EmbeddingModelVectorFieldsChangingEvent {
  static readonly EVENT_NAME = 'models.embedding-model-vector-fields-changing';

  private inUse = false;

  constructor(
    /** Catalog ID of the embedding model. */
    public readonly embeddingModelId: UUID,
    /** Orgs currently permitting the model. */
    public readonly permittingOrgIds: UUID[],
  ) {}

  reportVectorsInUse(): void {
    this.inUse = true;
  }

  get vectorsInUse(): boolean {
    return this.inUse;
  }
}
