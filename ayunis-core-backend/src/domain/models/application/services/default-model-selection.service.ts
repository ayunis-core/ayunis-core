import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { ModelModeDefaultLevel } from 'src/domain/models/domain/value-objects/model-mode-default-level.enum';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import {
  defaultLevelOrder,
  orderTeamDefaults,
  selectFallbackDefault,
  selectStoredDefault,
  type DefaultModelSelection,
  type DefaultModelSelectionOwner,
  type SelectedDefaultModel,
} from 'src/domain/models/domain/default-model-selection';
import {
  DefaultModelNotFoundError,
  OnlyAnonymousModelsAvailableError,
} from 'src/domain/models/application/models.errors';
import { DefaultModelSelectionsRepository } from 'src/domain/models/application/ports/default-model-selections.repository.port';
import { ModelModeEntriesRepository } from 'src/domain/models/application/ports/model-mode-entries.repository.port';
import { GetEffectiveLanguageModelsQuery } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.query';
import { GetEffectiveLanguageModelsUseCase } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.use-case';
import { GetDefaultModelQuery } from 'src/domain/models/application/use-cases/get-default-model/get-default-model.query';

/**
 * Loads what the default chain user → team → org → Auto → alphabetical needs,
 * level by level, until one gives a usable default.
 */
@Injectable()
export class DefaultModelSelectionService {
  constructor(
    private readonly getEffectiveLanguageModelsUseCase: GetEffectiveLanguageModelsUseCase,
    private readonly defaultModelSelectionsRepository: DefaultModelSelectionsRepository,
    private readonly modelModeEntriesRepository: ModelModeEntriesRepository,
  ) {}

  async select(query: GetDefaultModelQuery): Promise<SelectedDefaultModel> {
    const { models, overrideTeamIds } =
      await this.getEffectiveLanguageModelsUseCase.execute(
        new GetEffectiveLanguageModelsQuery(
          query.orgId,
          query.userId,
          query.excludedPermittedModelIds,
        ),
      );
    const permits = this.eligibleModels(models, query);

    for (const level of defaultLevelOrder(query.preferOrganizationDefault)) {
      const defaults = await this.loadDefaults(level, query, overrideTeamIds);
      for (const stored of defaults) {
        const modeEntries =
          stored.kind === 'mode'
            ? await this.modelModeEntriesRepository.findByMode(stored.mode)
            : [];
        const selected = selectStoredDefault(stored, permits, modeEntries);
        if (selected) return selected;
      }
    }
    return selectFallbackDefault(
      permits,
      await this.modelModeEntriesRepository.findByMode(ModelMode.AUTO),
    );
  }

  private eligibleModels(
    models: PermittedLanguageModel[],
    query: GetDefaultModelQuery,
  ): PermittedLanguageModel[] {
    if (models.length === 0) throw new DefaultModelNotFoundError(query.orgId);
    const eligible = query.excludeAnonymousOnly
      ? models.filter((model) => !model.anonymousOnly)
      : models;
    if (eligible.length === 0) {
      throw new OnlyAnonymousModelsAvailableError(query.orgId);
    }
    return eligible;
  }

  private async loadDefaults(
    level: ModelModeDefaultLevel,
    query: GetDefaultModelQuery,
    teamIds: UUID[],
  ): Promise<DefaultModelSelection[]> {
    switch (level) {
      case ModelModeDefaultLevel.USER:
        return query.userId ? this.loadDefault({ userId: query.userId }) : [];
      case ModelModeDefaultLevel.TEAM:
        if (teamIds.length === 0) return [];
        return orderTeamDefaults(
          await this.defaultModelSelectionsRepository.findForTeams(teamIds),
          query.excludedPermittedModelIds ?? [],
        );
      case ModelModeDefaultLevel.ORG:
        return this.loadDefault({ orgId: query.orgId });
    }
  }

  private async loadDefault(
    owner: DefaultModelSelectionOwner,
  ): Promise<DefaultModelSelection[]> {
    const stored = await this.defaultModelSelectionsRepository.find(owner);
    return stored ? [stored] : [];
  }
}
