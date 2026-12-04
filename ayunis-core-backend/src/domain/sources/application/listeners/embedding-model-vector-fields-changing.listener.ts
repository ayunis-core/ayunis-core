import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EmbeddingModelVectorFieldsChangingEvent } from 'src/domain/models/application/events/embedding-model-vector-fields-changing.event';
import { HasIndexedSourceInOrgsQuery } from 'src/domain/sources/application/use-cases/has-indexed-source-in-orgs/has-indexed-source-in-orgs.query';
import { HasIndexedSourceInOrgsUseCase } from 'src/domain/sources/application/use-cases/has-indexed-source-in-orgs/has-indexed-source-in-orgs.use-case';

/**
 * Rejects a name or dimensions change of an embedding model while documents
 * hold its vectors: documents recorded with the model, or documents of an org
 * permitting it.
 */
@Injectable()
export class EmbeddingModelVectorFieldsChangingListener {
  constructor(
    private readonly hasIndexedSourceInOrgsUseCase: HasIndexedSourceInOrgsUseCase,
  ) {}

  // Unsuppressed: a failed lookup must fail the change, not allow it.
  @OnEvent(EmbeddingModelVectorFieldsChangingEvent.EVENT_NAME, {
    suppressErrors: false,
  })
  async handle(event: EmbeddingModelVectorFieldsChangingEvent): Promise<void> {
    const indexed = await this.hasIndexedSourceInOrgsUseCase.execute(
      new HasIndexedSourceInOrgsQuery(
        event.embeddingModelId,
        event.permittingOrgIds,
      ),
    );
    if (indexed) {
      event.reportVectorsInUse();
    }
  }
}
