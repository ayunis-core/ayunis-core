/** What a usage entry costs the organization. */
export class Charge {
  constructor(
    /** Cost in EUR. */
    public readonly eur: number,
    /**
     * `eur` × credits per euro; `null` when credits per euro is not
     * configured, which counts as 0 credits like an unpriced entry.
     */
    public readonly credits: number | null,
  ) {}

  /** `null` when the consumption has no price. */
  static of(eur: number | null, creditsPerEuro: number | null): Charge | null {
    if (eur === null) return null;
    return new Charge(
      eur,
      creditsPerEuro === null ? null : eur * creditsPerEuro,
    );
  }
}
