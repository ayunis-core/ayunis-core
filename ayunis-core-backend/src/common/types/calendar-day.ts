/// <reference lib="esnext.temporal" />

const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A day on the calendar without a time or a time zone, such as a date a person
 * typed into a form. It becomes an instant only together with a time zone.
 */
export class CalendarDay {
  // Kept as the ISO text, not the Temporal object, which has no own
  // properties: a structural comparison such as a test's `toEqual` would
  // otherwise call any two days equal.
  private readonly iso: string;

  private constructor(day: Temporal.PlainDate) {
    this.iso = day.toString();
  }

  /** Reads `YYYY-MM-DD`; null when the text is not a day that exists. */
  static parse(text: string): CalendarDay | null {
    if (!ISO_DAY_PATTERN.test(text)) return null;
    const [year, month, day] = text.split('-').map(Number);
    if (month === 0 || day === 0) return null;
    // Out-of-range fields are clamped, so 30 February reads back as the 28th.
    const clamped = Temporal.PlainDate.from({ year, month, day });
    return clamped.toString() === text ? new CalendarDay(clamped) : null;
  }

  static ofInstant(instant: Date, timeZone: string): CalendarDay {
    const day = Temporal.Instant.fromEpochMilliseconds(instant.getTime())
      .toZonedDateTimeISO(timeZone)
      .toPlainDate();
    if (day.year < 0 || day.year > 9999) {
      throw new RangeError(
        `${instant.toISOString()} is outside years 0000-9999`,
      );
    }
    return new CalendarDay(day);
  }

  /**
   * The first instant of this day in the time zone, which is 01:00 where the
   * clocks change at midnight. Throws for a day the zone skipped when it moved
   * across the date line.
   */
  startIn(timeZone: string): Date {
    const day = Temporal.PlainDate.from(this.iso);
    const start = day.toZonedDateTime(timeZone);
    if (!start.toPlainDate().equals(day)) {
      throw new RangeError(`${this.toString()} does not exist in ${timeZone}`);
    }
    return new Date(start.epochMilliseconds);
  }

  equals(other: CalendarDay): boolean {
    return this.iso === other.iso;
  }

  toString(): string {
    return this.iso;
  }

  toJSON(): string {
    return this.toString();
  }
}
