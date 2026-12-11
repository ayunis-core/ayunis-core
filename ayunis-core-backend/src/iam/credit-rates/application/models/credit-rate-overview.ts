import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';

export interface CreditRateOverview {
  creditRate: CreditRate;
  orgCount: number;
}
