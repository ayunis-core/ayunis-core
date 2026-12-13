import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedModelError } from 'src/domain/models/application/models.errors';
import { DefaultModelSelectionsRepository } from 'src/domain/models/application/ports/default-model-selections.repository.port';
import { ModelModeEntriesRepository } from 'src/domain/models/application/ports/model-mode-entries.repository.port';
import { ModelModeDefaultScopeService } from 'src/domain/models/application/services/model-mode-default-scope.service';
import { resolveModelMode } from 'src/domain/models/application/util/resolve-model-mode.util';
import type { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { GetModelModeDefaultQuery } from './get-model-mode-default.query';

export interface ModelModeDefault {
  mode: ModelMode | null;
  /** Healthy model the mode currently resolves to, non-anonymous-only first. */
  currentPermittedModel: PermittedLanguageModel | null;
  /** Modes a new chat on this level could currently resolve to a model. */
  availableModes: ModelMode[];
}

@Injectable()
export class GetModelModeDefaultUseCase {
  private readonly logger = new Logger(GetModelModeDefaultUseCase.name);

  constructor(
    private readonly scopeService: ModelModeDefaultScopeService,
    private readonly defaultModelSelectionsRepository: DefaultModelSelectionsRepository,
    private readonly modelModeEntriesRepository: ModelModeEntriesRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedModelError)
  async execute(query: GetModelModeDefaultQuery): Promise<ModelModeDefault> {
    this.logger.log(
      { level: query.level, teamId: query.teamId },
      'Getting model mode default',
    );
    const scope = await this.scopeService.resolve(query.level, query.teamId);
    const modes = Object.values(ModelMode);
    const [selection, grants, entriesByMode] = await Promise.all([
      this.defaultModelSelectionsRepository.find(scope.target),
      scope.grants(),
      Promise.all(
        modes.map((m) => this.modelModeEntriesRepository.findByMode(m)),
      ),
    ]);
    const entriesOf = (m: ModelMode) => entriesByMode[modes.indexOf(m)];
    // Mirrors chat creation: a regular resolution (Auto may fall back to a
    // faulted model) wins; only a mode with none binds anonymous-only models.
    const isAnonymousOnly = (m: ModelMode) =>
      resolveModelMode(m, entriesOf(m), grants, false) === null;
    const resolve = (
      m: ModelMode,
      options?: { allowFaultedFallback: boolean },
    ) => resolveModelMode(m, entriesOf(m), grants, isAnonymousOnly(m), options);
    const mode = selection?.kind === 'mode' ? selection.mode : null;

    return {
      mode,
      currentPermittedModel: mode
        ? resolve(mode, { allowFaultedFallback: false })
        : null,
      availableModes: modes.filter((m) => resolve(m) !== null),
    };
  }
}
