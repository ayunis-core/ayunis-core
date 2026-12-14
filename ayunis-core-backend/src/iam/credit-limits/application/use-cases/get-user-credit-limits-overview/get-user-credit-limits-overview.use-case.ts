import type { UUID } from 'crypto';
import type { User } from 'src/iam/users/domain/user.entity';
import type { UserCreditLimitOverviewItem } from './user-credit-limit.result';
import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { FindUsersByIdsUseCase } from 'src/iam/users/application/use-cases/find-users-by-ids/find-users-by-ids.use-case';
import { FindUsersByIdsQuery } from 'src/iam/users/application/use-cases/find-users-by-ids/find-users-by-ids.query';
import { FindAllUserIdsByOrgIdUseCase } from 'src/iam/users/application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.use-case';
import { FindAllUserIdsByOrgIdQuery } from 'src/iam/users/application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.query';
import { GetMonthlyCreditUsageForUsersUseCase } from 'src/domain/usage/application/use-cases/get-monthly-credit-usage-for-users/get-monthly-credit-usage-for-users.use-case';
import { GetMonthlyCreditUsageForUsersQuery } from 'src/domain/usage/application/use-cases/get-monthly-credit-usage-for-users/get-monthly-credit-usage-for-users.query';
import { CreditLimitRepository } from 'src/iam/credit-limits/application/ports/credit-limit.repository.port';
import type { UserCreditLimit } from 'src/iam/credit-limits/domain/user-credit-limit.entity';
import { selectUserCreditLimits } from 'src/iam/credit-limits/application/util/select-user-credit-limits.util';
import type { UserCreditAllowance } from 'src/iam/credit-limits/application/util/select-user-credit-limits.util';
import { UnexpectedCreditLimitError } from 'src/iam/credit-limits/application/credit-limits.errors';
import { GetUserCreditLimitsOverviewQuery } from './get-user-credit-limits-overview.query';
import { getRequiredOrgId } from 'src/common/context/required-context';

@Injectable()
export class GetUserCreditLimitsOverviewUseCase {
  private readonly logger = new Logger(GetUserCreditLimitsOverviewUseCase.name);

  constructor(
    private readonly creditLimitRepository: CreditLimitRepository,
    private readonly contextService: ContextService,
    private readonly findUsersByIdsUseCase: FindUsersByIdsUseCase,
    private readonly getMonthlyCreditUsageForUsersUseCase: GetMonthlyCreditUsageForUsersUseCase,
    private readonly findAllUserIdsByOrgIdUseCase: FindAllUserIdsByOrgIdUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedCreditLimitError)
  async execute(
    query: GetUserCreditLimitsOverviewQuery = new GetUserCreditLimitsOverviewQuery(),
  ): Promise<UserCreditLimitOverviewItem[]> {
    const orgId = getRequiredOrgId(this.contextService);

    this.logger.log({ orgId }, 'Listing user credit limits');

    const limits = await this.creditLimitRepository.findUserLimits(orgId);
    const userLimits = selectUserCreditLimits(limits);
    if (query.includeDefaultLimitedUsers) {
      userLimits.push(...(await this.findDefaultLimitedUsers(orgId, limits)));
    }
    return this.enrich(orgId, userLimits, query.since);
  }

  private async findDefaultLimitedUsers(
    orgId: UUID,
    individualLimits: UserCreditLimit[],
  ): Promise<UserCreditAllowance[]> {
    const defaultLimit =
      await this.creditLimitRepository.findDefaultUserLimit(orgId);
    if (!defaultLimit) {
      return [];
    }

    const individuallyLimited = new Set(
      individualLimits.map((limit) => limit.userId),
    );
    const userIds = await this.findAllUserIdsByOrgIdUseCase.execute(
      new FindAllUserIdsByOrgIdQuery(orgId),
    );
    return userIds
      .filter((userId) => !individuallyLimited.has(userId))
      .map((userId) => ({
        userId,
        monthlyCredits: defaultLimit.monthlyCredits,
      }));
  }

  private async enrich(
    orgId: UUID,
    userLimits: UserCreditAllowance[],
    since?: Date,
  ): Promise<UserCreditLimitOverviewItem[]> {
    if (userLimits.length === 0) {
      return [];
    }

    const userIds = userLimits.map((userLimit) => userLimit.userId);
    const [users, creditsUsedByUser] = await Promise.all([
      this.findUsersByIdsUseCase.execute(new FindUsersByIdsQuery(userIds)),
      this.getMonthlyCreditUsageForUsersUseCase.execute(
        new GetMonthlyCreditUsageForUsersQuery(orgId, userIds, since),
      ),
    ]);

    const userById = new Map<UUID, User>();
    for (const user of users) {
      userById.set(user.id, user);
    }

    return userLimits.map(({ userId, monthlyCredits }) => {
      const user = userById.get(userId);
      return {
        userId,
        name: user?.name ?? '',
        email: user?.email ?? '',
        monthlyCredits,
        creditsUsed: user ? (creditsUsedByUser.get(userId) ?? 0) : 0,
      };
    });
  }
}
