import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { isSuperAdmin } from 'src/common/context/required-context';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { UnexpectedModelError } from 'src/domain/models/application/models.errors';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import { EffectiveModelScopeResolverService } from 'src/domain/models/application/services/effective-model-scope-resolver.service';
import { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { mergeTeamGrants } from 'src/domain/models/domain/team-grants';
import type { EffectiveLanguageModelsResult } from './effective-language-models.result';
import { GetEffectiveLanguageModelsQuery } from './get-effective-language-models.query';

@Injectable()
export class GetEffectiveLanguageModelsUseCase {
  private readonly logger = new Logger(GetEffectiveLanguageModelsUseCase.name);

  constructor(
    private readonly permittedModelsRepository: PermittedModelsRepository,
    private readonly scopeResolver: EffectiveModelScopeResolverService,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedModelError)
  async execute(
    query: GetEffectiveLanguageModelsQuery,
  ): Promise<EffectiveLanguageModelsResult> {
    this.logger.log(
      { userId: query.userId, orgId: query.orgId },
      'Resolving effective language models',
    );
    this.validateOrgAccess(query.orgId);

    const scope = await this.scopeResolver.resolve(query.orgId, query.userId);
    if (scope.overrideTeamIds.length === 0) {
      const models = await this.permittedModelsRepository.findManyLanguage(
        query.orgId,
      );
      return {
        models: this.withoutExcluded(models, query.excludedPermittedModelIds),
        overrideTeamIds: [],
      };
    }

    const teamGrants =
      await this.permittedModelsRepository.findManyLanguageByTeams(
        scope.overrideTeamIds,
        query.orgId,
      );
    return {
      models: mergeTeamGrants(
        this.withoutExcluded(teamGrants, query.excludedPermittedModelIds),
      ),
      overrideTeamIds: scope.overrideTeamIds,
    };
  }

  private validateOrgAccess(queryOrgId: UUID): void {
    const orgId = this.contextService.get('orgId');
    if (orgId !== queryOrgId && !isSuperAdmin(this.contextService)) {
      throw new UnauthorizedAccessError();
    }
  }

  private withoutExcluded(
    models: PermittedLanguageModel[],
    excludedIds: UUID[],
  ): PermittedLanguageModel[] {
    return models.filter((model) => !excludedIds.includes(model.id));
  }
}
