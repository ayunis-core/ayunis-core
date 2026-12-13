import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getUserContext } from 'src/common/context/required-context';
import { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import { HasPermissionQuery } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.query';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import { RoutinesRepository } from 'src/domain/routines/application/ports/routines.repository.port';
import { UnexpectedRoutineError } from 'src/domain/routines/application/routines.errors';
import type { Routine } from 'src/domain/routines/domain/routine.entity';

/**
 * The current user's routines, for callers outside the routines endpoints
 * (the chat's routine widgets). Returns null where those endpoints would
 * refuse the user: no user, or no `manage_routines`.
 */
@Injectable()
export class FindManageableRoutinesUseCase {
  private readonly logger = new Logger(FindManageableRoutinesUseCase.name);

  constructor(
    private readonly routinesRepository: RoutinesRepository,
    private readonly contextService: ContextService,
    private readonly hasPermissionUseCase: HasPermissionUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRoutineError)
  async execute(): Promise<Routine[] | null> {
    const user = getUserContext(this.contextService);
    if (!user) return null;
    const permitted = await this.hasPermissionUseCase.execute(
      new HasPermissionQuery(user.orgId, user.role, Permission.MANAGE_ROUTINES),
    );
    if (!permitted) return null;
    this.logger.log('Listing manageable routines');
    return this.routinesRepository.findAllByUserId(user.userId);
  }
}
