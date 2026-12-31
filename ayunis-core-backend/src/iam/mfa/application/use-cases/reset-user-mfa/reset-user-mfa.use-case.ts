import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { FindUserByIdUseCase } from 'src/iam/users/application/use-cases/find-user-by-id/find-user-by-id.use-case';
import { FindUserByIdQuery } from 'src/iam/users/application/use-cases/find-user-by-id/find-user-by-id.query';
import {
  UserNotFoundError,
  UserUnauthorizedError,
} from 'src/iam/users/application/users.errors';
import { UserTotpsRepository } from 'src/iam/mfa/application/ports/user-totps.repository.port';
import { MfaRecoveryCodesRepository } from 'src/iam/mfa/application/ports/mfa-recovery-codes.repository.port';
import {
  MfaSelfResetNotAllowedError,
  UnexpectedMfaError,
} from 'src/iam/mfa/application/mfa.errors';
import { ResetUserMfaCommand } from './reset-user-mfa.command';

/**
 * Admin lockout recovery: removes a user's TOTP enrollment and recovery
 * codes so they can sign in with their password and re-enroll.
 */
@Injectable()
export class ResetUserMfaUseCase {
  private readonly logger = new Logger(ResetUserMfaUseCase.name);

  constructor(
    private readonly contextService: ContextService,
    private readonly findUserByIdUseCase: FindUserByIdUseCase,
    private readonly userTotpsRepository: UserTotpsRepository,
    private readonly recoveryCodesRepository: MfaRecoveryCodesRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedMfaError)
  async execute(command: ResetUserMfaCommand): Promise<void> {
    this.logger.log({ targetUserId: command.targetUserId }, 'resetUserMfa');

    const requesterId = this.contextService.get('userId');
    const requesterOrgId = this.contextService.get('orgId');
    if (!requesterId || !requesterOrgId) {
      throw new UserUnauthorizedError('User not authenticated');
    }
    if (command.targetUserId === requesterId) {
      throw new MfaSelfResetNotAllowedError();
    }

    const targetUser = await this.findUserByIdUseCase.execute(
      new FindUserByIdQuery(command.targetUserId),
    );

    // Cross-org resets must look like a missing user, not a permission gap.
    if (targetUser.orgId !== requesterOrgId) {
      throw new UserNotFoundError(command.targetUserId);
    }

    await this.deleteEnrollment(command.targetUserId);
  }

  @Transactional()
  private async deleteEnrollment(userId: UUID): Promise<void> {
    await this.userTotpsRepository.lockEnrollment(userId);
    await this.recoveryCodesRepository.deleteByUserId(userId);
    await this.userTotpsRepository.deleteByUserId(userId);
  }
}
