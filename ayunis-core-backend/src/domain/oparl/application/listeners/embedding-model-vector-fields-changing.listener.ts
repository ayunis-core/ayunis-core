import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EmbeddingModelVectorFieldsChangingEvent } from 'src/domain/models/application/events/embedding-model-vector-fields-changing.event';
import { HasOparlVectorsOfModelQuery } from 'src/domain/oparl/application/use-cases/has-oparl-vectors-of-model/has-oparl-vectors-of-model.query';
import { HasOparlVectorsOfModelUseCase } from 'src/domain/oparl/application/use-cases/has-oparl-vectors-of-model/has-oparl-vectors-of-model.use-case';

/**
 * Rejects a name or dimensions change of an embedding model while chunks of
 * the OParl mirror, which no org owns, hold its vectors.
 */
@Injectable()
export class OparlEmbeddingModelVectorFieldsChangingListener {
  constructor(
    private readonly hasOparlVectorsOfModelUseCase: HasOparlVectorsOfModelUseCase,
  ) {}

  // Unsuppressed: a failed lookup must fail the change, not allow it.
  @OnEvent(EmbeddingModelVectorFieldsChangingEvent.EVENT_NAME, {
    suppressErrors: false,
  })
  async handle(event: EmbeddingModelVectorFieldsChangingEvent): Promise<void> {
    const hasVectors = await this.hasOparlVectorsOfModelUseCase.execute(
      new HasOparlVectorsOfModelQuery(event.embeddingModelId),
    );
    if (hasVectors) {
      event.reportVectorsInUse();
    }
  }
}
