import { Injectable, Logger } from '@nestjs/common';
import { ApplicationError } from 'src/common/errors/base.error';
import { UserTotpsRepository } from 'src/iam/mfa/application/ports/user-totps.repository.port';
import { MfaRecoveryCodesRepository } from 'src/iam/mfa/application/ports/mfa-recovery-codes.repository.port';
import { UnexpectedMfaError } from 'src/iam/mfa/application/mfa.errors';
import { GetMfaStatusQuery } from './get-mfa-status.query';

export interface MfaStatus {
  enabled: boolean;
  confirmedAt: Date | null;
  recoveryCodesRemaining: number;
}

@Injectable()
export class GetMfaStatusUseCase {
  private readonly logger = new Logger(GetMfaStatusUseCase.name);

  constructor(
    private readonly userTotpsRepository: UserTotpsRepository,
    private readonly recoveryCodesRepository: MfaRecoveryCodesRepository,
  ) {}

  async execute(query: GetMfaStatusQuery): Promise<MfaStatus> {
    this.logger.log({ userId: query.userId }, 'getMfaStatus');

    try {
      const totp = await this.userTotpsRepository.findByUserId(query.userId);
      if (!totp?.isConfirmed()) {
        return { enabled: false, confirmedAt: null, recoveryCodesRemaining: 0 };
      }

      const recoveryCodesRemaining =
        await this.recoveryCodesRepository.countUnusedByUserId(query.userId);

      return {
        enabled: true,
        confirmedAt: totp.confirmedAt,
        recoveryCodesRemaining,
      };
    } catch (error) {
      if (error instanceof ApplicationError) throw error;
      this.logger.error({ err: error as Error }, 'Error getting MFA status');
      throw new UnexpectedMfaError(error);
    }
  }
}
