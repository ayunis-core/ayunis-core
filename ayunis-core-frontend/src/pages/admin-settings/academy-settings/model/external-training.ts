import type {
  OrgCertificateStatusResponseDto,
  OrgMemberAcademyChapterResponseDto,
} from '@ayunis/api-client/schemas';
import { calendarDateOfDay } from '@/shared/lib/calendar-day';

export interface ExternalTrainingFormFields {
  /** `YYYY-MM-DD`, the day the member completed the external training. */
  completedOn: string;
}

/** Today as `YYYY-MM-DD` in UTC, the calendar the backend validates external trainings against. */
export function todayInUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function dayOfCalendarDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The days the backend accepts for an external training: the last 12 months up to today. */
export function selectableTrainingDays(today: string = todayInUtc()): {
  earliest: Date;
  latest: Date;
} {
  const latest = calendarDateOfDay(today);
  // The first day whose validity has not ended: a day a year back, give or
  // take the leap day, so the search starts a few days before that.
  const earliest = new Date(
    latest.getFullYear() - 1,
    latest.getMonth(),
    latest.getDate() - 3,
  );
  while (validUntil(earliest) <= latest) {
    earliest.setDate(earliest.getDate() + 1);
  }
  return { earliest, latest };
}

/**
 * The backend's validity rule (`AcademyCompletion.expiryOf`): the same day a
 * year later, or the last day of that month where the day does not exist.
 */
function validUntil(day: Date): Date {
  const year = day.getFullYear() + 1;
  const lastDayOfMonth = new Date(year, day.getMonth() + 1, 0).getDate();
  return new Date(
    year,
    day.getMonth(),
    Math.min(day.getDate(), lastDayOfMonth),
  );
}

type CertificateStanding = Pick<
  OrgCertificateStatusResponseDto,
  'academyCompletedAt' | 'externalTrainingCompletedOn'
>;

export function hasExternalTraining(entry: CertificateStanding): boolean {
  return entry.externalTrainingCompletedOn !== null;
}

/** We issue a participation confirmation only for a completion of the Academy itself. */
export function hasParticipationConfirmation(
  entry: CertificateStanding,
): boolean {
  return entry.academyCompletedAt !== null;
}

/**
 * An external training waives the Academy as a whole; it says nothing about
 * any one chapter. The only per-chapter fact is a confirmation in the Academy.
 */
export function confirmedInAcademyCount(
  chapters: readonly Pick<
    OrgMemberAcademyChapterResponseDto,
    'confirmedInAcademy'
  >[],
): number {
  return chapters.filter((chapter) => chapter.confirmedInAcademy).length;
}
