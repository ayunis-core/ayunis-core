const MICRO_EUR_PER_EUR = 1_000_000;

// Ledger costs have six decimals. Comparing whole micro-euros keeps float
// rounding (€0.10 + €0.70 adding up to €0.7999…) from deciding whether a
// window is reached.
function toMicroEur(eur: number): number {
  return Math.round(eur * MICRO_EUR_PER_EUR);
}

function isPositive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

/** A priced usage entry: when it was recorded and what it cost in EUR. */
export interface CostEntry {
  createdAt: Date;
  costEur: number;
}

/** A user's cost in one window and, while it is reached, when it drops below the amount. */
export class CostWindowUsage {
  constructor(
    public readonly costEur: number,
    /** `null` while the cost is below the window's amount. */
    public readonly availableAt: Date | null,
  ) {}
}

/**
 * A sliding window over a user's usage cost: the entries of the last
 * `lengthMs`, measured against an amount in EUR. An entry drops out of the
 * window `lengthMs` after it was recorded.
 */
export class CostWindow {
  constructor(
    public readonly lengthMs: number,
    public readonly amountEur: number,
  ) {
    if (!isPositive(lengthMs) || !isPositive(toMicroEur(amountEur))) {
      throw new RangeError(
        `A cost window needs a positive length and an amount of at least one micro-euro, got ${lengthMs} ms and EUR ${amountEur}`,
      );
    }
  }

  /** Entries recorded after this moment count towards the window at `now`. */
  start(now: Date): Date {
    return new Date(now.getTime() - this.lengthMs);
  }

  isReachedBy(costEur: number): boolean {
    return toMicroEur(costEur) >= toMicroEur(this.amountEur);
  }

  /**
   * The cost of `entries`, the window's priced entries oldest first, and the
   * earliest moment enough of them have dropped out for it to fall below the
   * amount.
   */
  measure(entries: CostEntry[]): CostWindowUsage {
    const total = entries.reduce(
      (sum, entry) => sum + toMicroEur(entry.costEur),
      0,
    );
    return new CostWindowUsage(
      total / MICRO_EUR_PER_EUR,
      this.releaseTime(entries, total),
    );
  }

  private releaseTime(entries: CostEntry[], total: number): Date | null {
    const amount = toMicroEur(this.amountEur);
    let remaining = total;
    for (const entry of entries) {
      if (remaining < amount) break;
      remaining -= toMicroEur(entry.costEur);
      if (remaining < amount) {
        return new Date(entry.createdAt.getTime() + this.lengthMs);
      }
    }
    return null;
  }
}
