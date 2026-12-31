import type { UserCreditAllowance } from 'src/iam/credit-limits/domain/effective-user-limit';
import type { UserCreditLimit } from 'src/iam/credit-limits/domain/user-credit-limit.entity';

export function selectUserCreditLimits(
  limits: UserCreditLimit[],
): UserCreditAllowance[] {
  return limits.map((limit) => ({
    userId: limit.userId,
    monthlyCredits: limit.monthlyCredits,
  }));
}
