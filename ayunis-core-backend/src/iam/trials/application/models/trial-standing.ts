import type { Trial } from 'src/iam/trials/domain/trial.entity';

/**
 * A trial ended by a subscription has no credits left, whatever it had used,
 * and stays ended after that subscription ends.
 */
export class TrialStanding {
  readonly creditsRemaining: number;

  constructor(
    readonly trial: Trial,
    readonly creditsUsed: number,
    readonly endedBySubscription: boolean,
  ) {
    this.creditsRemaining = endedBySubscription
      ? 0
      : Math.max(0, trial.creditAllowance - creditsUsed);
  }

  get exhausted(): boolean {
    return this.creditsRemaining <= 0;
  }
}
