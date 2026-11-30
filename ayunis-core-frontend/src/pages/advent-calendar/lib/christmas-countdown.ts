import { adventSeasonYear } from '@/features/advent-calendar';

const DAY_MS = 24 * 60 * 60 * 1000;

const berlinIsoDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function daysUntilChristmasEve(now: Date): number {
  const today = Date.parse(`${berlinIsoDate.format(now)}T00:00:00Z`);
  const christmasEve = Date.UTC(adventSeasonYear(now), 11, 24);
  return Math.round((christmasEve - today) / DAY_MS);
}
