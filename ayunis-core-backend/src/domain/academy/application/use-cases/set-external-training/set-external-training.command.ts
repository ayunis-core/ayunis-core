import type { UUID } from 'crypto';
import type { CalendarDay } from 'src/common/types/calendar-day';

export class SetExternalTrainingCommand {
  public readonly userId: UUID;
  public readonly completedOn: CalendarDay;
  public readonly recordedByUserId: UUID;

  constructor(params: {
    userId: UUID;
    completedOn: CalendarDay;
    recordedByUserId: UUID;
  }) {
    this.userId = params.userId;
    this.completedOn = params.completedOn;
    this.recordedByUserId = params.recordedByUserId;
  }
}
