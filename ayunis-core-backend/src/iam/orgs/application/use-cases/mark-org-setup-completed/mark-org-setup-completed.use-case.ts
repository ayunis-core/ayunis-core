import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { OrgsRepository } from 'src/iam/orgs/application/ports/orgs.repository.port';
import {
  OrgSetupAlreadyCompletedError,
  OrgUnauthorizedError,
  UnexpectedOrgError,
} from 'src/iam/orgs/application/orgs.errors';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';

/**
 * Marks the current admin's organization as set up. Only the first admin to
 * finish wins; a second one gets `OrgSetupAlreadyCompletedError`, so callers
 * can keep their own setup writes from overwriting the first admin's.
 */
@Injectable()
export class MarkOrgSetupCompletedUseCase {
  private readonly logger = new Logger(MarkOrgSetupCompletedUseCase.name);

  constructor(
    private readonly orgs: OrgsRepository,
    private readonly context: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedOrgError)
  async execute(): Promise<void> {
    const { orgId, role } = getRequiredUserContext(this.context);
    this.logger.log({ orgId }, 'execute');
    if (role !== UserRole.ADMIN) {
      throw new OrgUnauthorizedError('Org admin privileges required');
    }
    if (!(await this.orgs.markSetupCompleted(orgId))) {
      throw new OrgSetupAlreadyCompletedError(orgId);
    }
  }
}
