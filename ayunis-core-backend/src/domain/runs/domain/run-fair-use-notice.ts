import type { FairUseWindowName } from 'src/iam/quotas/domain/fair-use-checkpoint';

/** What a user may learn about a fair-use refusal the run carries on past. */
export interface FairUseNotice {
  /** ISO time from which premium work is available again. */
  availableAt: string;
  window: FairUseWindowName;
  /** Display name of the free model the run continues with, if it switched to one. */
  fallbackModelName?: string;
}

export class RunFairUseNotice {
  constructor(public readonly notice: FairUseNotice) {}
}

/** Custom runtime event of a tool whose paid work fair use refused. */
export const FAIR_USE_NOTICE_EVENT = 'fair_use_notice';
