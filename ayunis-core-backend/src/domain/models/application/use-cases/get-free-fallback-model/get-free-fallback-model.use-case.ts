import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedModelError } from 'src/domain/models/application/models.errors';
import { ModelModeEntriesRepository } from 'src/domain/models/application/ports/model-mode-entries.repository.port';
import { GetEffectiveLanguageModelsQuery } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.query';
import { GetEffectiveLanguageModelsUseCase } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.use-case';
import { resolveModelMode } from 'src/domain/models/application/util/resolve-model-mode.util';
import type { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { GetFreeFallbackModelQuery } from './get-free-fallback-model.query';

/**
 * The free model (`consumesCredits` false) a user can continue with when paid
 * models are unavailable to them: the first Auto entry they may use, else the
 * first of their free models by name, else none.
 */
@Injectable()
export class GetFreeFallbackModelUseCase {
  private readonly logger = new Logger(GetFreeFallbackModelUseCase.name);

  constructor(
    private readonly getEffectiveLanguageModelsUseCase: GetEffectiveLanguageModelsUseCase,
    private readonly modelModeEntriesRepository: ModelModeEntriesRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedModelError)
  async execute(
    query: GetFreeFallbackModelQuery,
  ): Promise<PermittedLanguageModel | null> {
    this.logger.log(
      { orgId: query.orgId, userId: query.userId },
      'Finding free fallback model',
    );
    const { models } = await this.getEffectiveLanguageModelsUseCase.execute(
      new GetEffectiveLanguageModelsQuery(query.orgId, query.userId),
    );
    const free = models.filter(
      (permit) =>
        !permit.model.consumesCredits &&
        (query.isAnonymous || !permit.anonymousOnly) &&
        (!query.needsVision || permit.model.canVision),
    );
    if (free.length === 0) return null;

    const autoEntries = await this.modelModeEntriesRepository.findByMode(
      ModelMode.AUTO,
    );
    return (
      resolveModelMode(ModelMode.AUTO, autoEntries, free, query.isAnonymous) ??
      [...free].sort((a, b) => a.model.name.localeCompare(b.model.name))[0]
    );
  }
}
