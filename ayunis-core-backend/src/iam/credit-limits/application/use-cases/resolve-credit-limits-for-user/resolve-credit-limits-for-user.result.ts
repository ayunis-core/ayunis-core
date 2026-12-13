import type { TeamCreditAllowance } from 'src/iam/credit-limits/application/util/select-team-credit-limits.util';

export interface CreditLimitsForUser {
  personalCreditLimit: number | null;
  teamCreditLimits: TeamCreditAllowance[];
}
