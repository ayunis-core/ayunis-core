import { Injectable } from '@nestjs/common';
import {
  getRequiredUserContext,
  isSuperAdmin,
} from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import type { AdventCalendarAccess } from 'src/domain/advent-calendar/domain/advent-calendar-access';
import { isAdventSeason } from 'src/domain/advent-calendar/domain/advent-calendar-season';
import { GetAdventCalendarEnabledUseCase } from 'src/iam/platform-config/application/use-cases/get-advent-calendar-enabled/get-advent-calendar-enabled.use-case';
import { AdventCalendarClock } from './advent-calendar-clock.service';

@Injectable()
export class AdventCalendarAccessService {
  constructor(
    private readonly clock: AdventCalendarClock,
    private readonly getEnabled: GetAdventCalendarEnabledUseCase,
    private readonly context: ContextService,
  ) {}

  async resolve(): Promise<AdventCalendarAccess> {
    getRequiredUserContext(this.context);
    const now = this.clock.now();
    const visible = isAdventSeason(now) && (await this.getEnabled.execute());
    return { now, visible, preview: isSuperAdmin(this.context) };
  }
}
