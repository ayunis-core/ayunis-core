import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UserTotpsRepository } from 'src/iam/mfa/application/ports/user-totps.repository.port';
import { MfaRecoveryCodesRepository } from 'src/iam/mfa/application/ports/mfa-recovery-codes.repository.port';
import { OrgMfaRequirementsRepository } from 'src/iam/mfa/application/ports/org-mfa-requirements.repository.port';
import {
  InvalidMfaCodeError,
  MfaLockedError,
  MfaRequiredByOrgError,
  UnexpectedMfaError,
} from 'src/iam/mfa/application/mfa.errors';
import { VerifyMfaCodeUseCase } from 'src/iam/mfa/application/use-cases/verify-mfa-code/verify-mfa-code.use-case';
import { VerifyMfaCodeCommand } from 'src/iam/mfa/application/use-cases/verify-mfa-code/verify-mfa-code.command';
import { DisableMfaCommand } from './disable-mfa.command';

@Injectable()
export class DisableMfaUseCase {
  private readonly logger = new Logger(DisableMfaUseCase.name);

  constructor(
    private readonly userTotpsRepository: UserTotpsRepository,
    private readonly recoveryCodesRepository: MfaRecoveryCodesRepository,
    private readonly orgMfaRequirementsRepository: OrgMfaRequirementsRepository,
    private readonly verifyMfaCodeUseCase: VerifyMfaCodeUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedMfaError)
  async execute(command: DisableMfaCommand): Promise<void> {
    this.logger.log({ userId: command.userId }, 'disableMfa');

    // Checked before code verification so no recovery code is consumed on
    // an attempt that is forbidden anyway.
    const requirement = await this.orgMfaRequirementsRepository.findByOrgId(
      command.orgId,
    );
    if (requirement?.required) {
      throw new MfaRequiredByOrgError();
    }

    const rejection = await this.verifyAndDelete(command);
    if (rejection) throw rejection;
  }

  /**
   * Returns a rejected code instead of throwing it, because throwing would
   * roll back the counted failure. The enrollment lock taken by
   * VerifyMfaCodeUseCase is held until the deletion is committed.
   */
  @Transactional()
  private async verifyAndDelete(
    command: DisableMfaCommand,
  ): Promise<InvalidMfaCodeError | MfaLockedError | null> {
    try {
      await this.verifyMfaCodeUseCase.execute(
        new VerifyMfaCodeCommand(command.userId, command.code),
      );
    } catch (error) {
      if (
        error instanceof InvalidMfaCodeError ||
        error instanceof MfaLockedError
      )
        return error;
      throw error;
    }

    await this.recoveryCodesRepository.deleteByUserId(command.userId);
    await this.userTotpsRepository.deleteByUserId(command.userId);
    return null;
  }
}
