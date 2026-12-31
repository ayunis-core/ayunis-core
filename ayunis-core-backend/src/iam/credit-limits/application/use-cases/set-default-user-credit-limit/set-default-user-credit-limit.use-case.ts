import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredOrgId } from 'src/common/context/required-context';
import { CreditLimitRepository } from 'src/iam/credit-limits/application/ports/credit-limit.repository.port';
import { assertMonthlyCredits } from 'src/iam/credit-limits/domain/credit-limit.entity';
import { DefaultUserCreditLimit } from 'src/iam/credit-limits/domain/default-user-credit-limit.entity';
import { UnexpectedCreditLimitError } from 'src/iam/credit-limits/application/credit-limits.errors';
import { SetDefaultUserCreditLimitCommand } from './set-default-user-credit-limit.command';

@Injectable()
export class SetDefaultUserCreditLimitUseCase {
  private readonly logger = new Logger(SetDefaultUserCreditLimitUseCase.name);

  constructor(
    private readonly creditLimitRepository: CreditLimitRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedCreditLimitError)
  async execute(
    command: SetDefaultUserCreditLimitCommand,
  ): Promise<DefaultUserCreditLimit> {
    const orgId = getRequiredOrgId(this.contextService);
    assertMonthlyCredits(command.monthlyCredits);

    this.logger.log(
      { orgId, monthlyCredits: command.monthlyCredits },
      'Setting default user credit limit',
    );

    const existing =
      await this.creditLimitRepository.findDefaultUserLimit(orgId);

    return this.creditLimitRepository.save(
      new DefaultUserCreditLimit({
        id: existing?.id,
        orgId,
        monthlyCredits: command.monthlyCredits,
        createdAt: existing?.createdAt,
      }),
    );
  }
}
