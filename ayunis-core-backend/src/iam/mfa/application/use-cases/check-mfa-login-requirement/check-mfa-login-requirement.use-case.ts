import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { ApplicationError } from 'src/common/errors/base.error';
import { UserTotpsRepository } from 'src/iam/mfa/application/ports/user-totps.repository.port';
import { OrgMfaRequirementsRepository } from 'src/iam/mfa/application/ports/org-mfa-requirements.repository.port';
import { UnexpectedMfaError } from 'src/iam/mfa/application/mfa.errors';
import {
  mfaLoginRequirement,
  type MfaLoginRequirement,
} from 'src/iam/mfa/domain/mfa-login-requirement';
import { CheckMfaLoginRequirementQuery } from './check-mfa-login-requirement.query';

@Injectable()
export class CheckMfaLoginRequirementUseCase {
  private readonly logger = new Logger(CheckMfaLoginRequirementUseCase.name);

  constructor(
    private readonly userTotpsRepository: UserTotpsRepository,
    private readonly orgMfaRequirementsRepository: OrgMfaRequirementsRepository,
  ) {}

  async execute(
    query: CheckMfaLoginRequirementQuery,
  ): Promise<MfaLoginRequirement> {
    this.logger.log({ userId: query.userId }, 'checkMfaLoginRequirement');

    try {
      const totp = await this.userTotpsRepository.findByUserId(query.userId);
      const totpConfirmed = totp?.isConfirmed() ?? false;
      return mfaLoginRequirement({
        totpConfirmed,
        orgRequiresMfa:
          !totpConfirmed && (await this.orgRequiresMfa(query.orgId)),
      });
    } catch (error) {
      if (error instanceof ApplicationError) throw error;
      this.logger.error(
        {
          err: error as Error,
        },
        'Error checking MFA login requirement',
      );
      throw new UnexpectedMfaError(error);
    }
  }

  private async orgRequiresMfa(orgId: UUID): Promise<boolean> {
    const requirement =
      await this.orgMfaRequirementsRepository.findByOrgId(orgId);
    return requirement?.required ?? false;
  }
}
