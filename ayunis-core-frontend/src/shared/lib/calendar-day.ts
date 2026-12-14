/** A `YYYY-MM-DD` day as the same date on the browser's calendar, whatever its time zone. */
export function calendarDateOfDay(day: string): Date {
  const [year, month, dayOfMonth] = day.split('-').map(Number);
  return new Date(year, month - 1, dayOfMonth);
}
