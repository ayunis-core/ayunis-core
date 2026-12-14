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
      models: this.mergeTeamGrants(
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

  // One permit per catalog model: the anonymous-only grant if any, and no
  // memory or past-chat access unless every grant allows it.
  private mergeTeamGrants(
    models: PermittedLanguageModel[],
  ): PermittedLanguageModel[] {
    const byCatalogModelId = new Map<UUID, PermittedLanguageModel>();
    const deniesMemory = new Set<UUID>();
    const deniesChatHistory = new Set<UUID>();
    const grantsByPolicy = [...models].sort((a, b) =>
      this.compareGrantPriority(a, b),
    );
    for (const grant of grantsByPolicy) {
      if (!byCatalogModelId.has(grant.model.id)) {
        byCatalogModelId.set(grant.model.id, grant);
      }
      if (!grant.memoryAccess) deniesMemory.add(grant.model.id);
      if (!grant.chatHistoryAccess) deniesChatHistory.add(grant.model.id);
    }
    return [...byCatalogModelId.values()].map((grant) =>
      withPersonalContextAccess(grant, {
        memoryAccess: !deniesMemory.has(grant.model.id),
        chatHistoryAccess: !deniesChatHistory.has(grant.model.id),
      }),
    );
  }

  private compareGrantPriority(
    a: PermittedLanguageModel,
    b: PermittedLanguageModel,
  ): number {
    const catalogOrder = a.model.id.localeCompare(b.model.id);
    if (catalogOrder !== 0) return catalogOrder;
    if (a.anonymousOnly !== b.anonymousOnly) return a.anonymousOnly ? -1 : 1;
    return a.id.localeCompare(b.id);
  }
}

function withPersonalContextAccess(
  grant: PermittedLanguageModel,
  access: { memoryAccess: boolean; chatHistoryAccess: boolean },
): PermittedLanguageModel {
  if (
    grant.memoryAccess === access.memoryAccess &&
    grant.chatHistoryAccess === access.chatHistoryAccess
  ) {
    return grant;
  }
  return new PermittedLanguageModel({ ...grant, ...access });
}
