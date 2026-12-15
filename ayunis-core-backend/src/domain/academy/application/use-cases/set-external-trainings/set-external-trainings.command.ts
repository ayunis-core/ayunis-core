import type { UUID } from 'crypto';
import type { CalendarDay } from 'src/common/types/calendar-day';

export interface ExternalTrainingEntry {
  readonly userId: UUID;
  readonly completedOn: CalendarDay;
}

export class SetExternalTrainingsCommand {
  public readonly recordedByUserId: UUID;
  /** At most one entry per member: the entries are written in one statement. */
  public readonly entries: readonly ExternalTrainingEntry[];

  constructor(params: {
    recordedByUserId: UUID;
    entries: readonly ExternalTrainingEntry[];
  }) {
    this.recordedByUserId = params.recordedByUserId;
    this.entries = params.entries;
  }
}
