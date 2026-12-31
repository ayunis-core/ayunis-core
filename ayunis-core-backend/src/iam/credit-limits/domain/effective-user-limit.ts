import type { UUID } from 'crypto';
import type { DefaultUserCreditLimit } from './default-user-credit-limit.entity';
import type { UserCreditLimit } from './user-credit-limit.entity';

export interface UserCreditAllowance {
  userId: UUID;
  monthlyCredits: number;
}

/** An individual limit wins over the organization default, even a higher one. */
export function effectiveUserLimit(
  individualLimit: UserCreditLimit | null,
  defaultLimit: DefaultUserCreditLimit | null,
): number | null {
  return (individualLimit ?? defaultLimit)?.monthlyCredits ?? null;
}

export function defaultLimitedUsers(
  orgUserIds: UUID[],
  individualLimits: UserCreditLimit[],
  defaultLimit: DefaultUserCreditLimit,
): UserCreditAllowance[] {
  const individuallyLimited = new Set(
    individualLimits.map((limit) => limit.userId),
  );
  return orgUserIds
    .filter((userId) => !individuallyLimited.has(userId))
    .map((userId) => ({ userId, monthlyCredits: defaultLimit.monthlyCredits }));
}
