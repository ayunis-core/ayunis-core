import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import {
  getRequiredUserContext,
  isSuperAdmin,
} from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { UnexpectedModelError } from 'src/domain/models/application/models.errors';
import type { ManageableModel } from 'src/domain/models/application/models/manageable-model.model';
import { ModelsRepository } from 'src/domain/models/application/ports/models.repository.port';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import { ModelConfigurationService } from 'src/domain/models/application/services/model-configuration.service';
import type { Model } from 'src/domain/models/domain/model.entity';
import type { PermittedModel } from 'src/domain/models/domain/permitted-model.entity';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { GetManageableModelsByTypeQuery } from './get-manageable-models-by-type.query';

/**
 * An org may permit only one model of these types. A permit on an unavailable
 * model still blocks enabling a replacement, so the admin must see it to
 * remove it.
 */
const TYPES_LISTING_UNAVAILABLE_PERMITS: ReadonlySet<ModelType> = new Set([
  ModelType.EMBEDDING,
  ModelType.IMAGE_GENERATION,
]);

@Injectable()
export class GetManageableModelsByTypeUseCase {
  private readonly logger = new Logger(GetManageableModelsByTypeUseCase.name);

  constructor(
    private readonly modelsRepository: ModelsRepository,
    private readonly permittedModelsRepository: PermittedModelsRepository,
    private readonly contextService: ContextService,
    private readonly modelConfiguration: ModelConfigurationService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedModelError)
  async execute(
    query: GetManageableModelsByTypeQuery,
  ): Promise<ManageableModel[]> {
    this.assertCanManage(query);
    this.logger.log(
      { orgId: query.orgId, type: query.type },
      'getManageableModelsByType',
    );
    const [allModels, permittedModels] = await Promise.all([
      this.modelsRepository.findAll(),
      this.permittedModelsRepository.findAll(query.orgId),
    ]);
    const permitsByModelId = new Map(
      permittedModels.map((permit) => [permit.model.id, permit]),
    );
    return allModels
      .filter((model) => model.type === query.type)
      .flatMap((model) =>
        this.toManageableModel(model, permitsByModelId.get(model.id)),
      );
  }

  private assertCanManage(query: GetManageableModelsByTypeQuery): void {
    const { role, orgId } = getRequiredUserContext(this.contextService);
    const isOrgAdmin = role === UserRole.ADMIN && orgId === query.orgId;
    if (!isOrgAdmin && !isSuperAdmin(this.contextService)) {
      throw new UnauthorizedAccessError();
    }
  }

  private toManageableModel(
    model: Model,
    permittedModel: PermittedModel | undefined,
  ): ManageableModel[] {
    const isAvailable = this.modelConfiguration.isConfiguredAndActive(model);
    const isListed =
      isAvailable ||
      (permittedModel !== undefined &&
        TYPES_LISTING_UNAVAILABLE_PERMITS.has(model.type));
    return isListed ? [{ model, permittedModel, isAvailable }] : [];
  }
}
