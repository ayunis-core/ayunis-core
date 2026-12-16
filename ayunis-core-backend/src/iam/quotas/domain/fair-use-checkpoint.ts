import type { FairUseWindows } from 'src/iam/platform-config/domain/fair-use-windows';

export type FairUseWindowName = keyof FairUseWindows;

/** When work is checked against the user's fair-use windows. */
export enum FairUseCheckpoint {
  /** Work about to start, refused once a window's amount is reached. */
  START = 'start',
  /**
   * A paid model call of a chat run already under way. It may go past the
   * amount, so an accepted run can finish, and only a runaway run is stopped.
   */
  IN_RUN = 'in_run',
}

const AMOUNT_FACTOR: Readonly<Record<FairUseCheckpoint, number>> = {
  [FairUseCheckpoint.START]: 1,
  [FairUseCheckpoint.IN_RUN]: 1.2,
};

/** The multiple of a window's amount at which work at `checkpoint` is refused. */
export function amountFactorAt(checkpoint: FairUseCheckpoint): number {
  return AMOUNT_FACTOR[checkpoint];
}
