import type { UUID } from 'crypto';
import type { CalendarDay } from 'src/common/types/calendar-day';

export class SetOrgMemberExternalTrainingCommand {
  public readonly orgId: UUID;
  public readonly adminUserId: UUID;
  public readonly userId: UUID;
  public readonly completedOn: CalendarDay;

  constructor(params: {
    orgId: UUID;
    adminUserId: UUID;
    userId: UUID;
    completedOn: CalendarDay;
  }) {
    this.orgId = params.orgId;
    this.adminUserId = params.adminUserId;
    this.userId = params.userId;
    this.completedOn = params.completedOn;
  }
}
