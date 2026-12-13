import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import { UnexpectedModelError } from 'src/domain/models/application/models.errors';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';

/**
 * Switches memory and past-chat access together on every language model of
 * the current admin's organization, including team grants.
 */
@Injectable()
export class SetOrgModelsMemoryAccessUseCase {
  private readonly logger = new Logger(SetOrgModelsMemoryAccessUseCase.name);

  constructor(
    private readonly permittedModelsRepository: PermittedModelsRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedModelError)
  async execute(enabled: boolean): Promise<void> {
    const { orgId, role } = getRequiredUserContext(this.contextService);
    this.logger.log({ orgId, enabled }, 'execute');
    if (role !== UserRole.ADMIN) throw new UnauthorizedAccessError();
    await this.permittedModelsRepository.setMemoryAccessForOrg(orgId, enabled);
  }
}
