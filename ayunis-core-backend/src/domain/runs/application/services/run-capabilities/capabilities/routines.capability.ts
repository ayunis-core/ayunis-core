import { Injectable } from '@nestjs/common';
import { FindManageableRoutinesUseCase } from 'src/domain/routines/application/use-cases/find-manageable-routines/find-manageable-routines.use-case';
import type { Routine } from 'src/domain/routines/domain/routine.entity';
import { RoutineInternetAccess } from 'src/domain/routines/domain/routine-internet-access';
import {
  ROUTINE_LAST_MONTH_DAY,
  RoutineFrequency,
  type RoutineSchedule,
} from 'src/domain/routines/domain/routine-frequency';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { assembleTools } from 'src/domain/runs/application/util/run-capabilities/assemble-tools.util';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import type {
  CapabilityContribution,
  RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

/**
 * The create/edit routine widgets, offered only to users the routines
 * endpoints would let save them. `edit_routine` lists the user's routines.
 */
@Injectable()
export class RoutinesCapability implements RunCapability {
  readonly id = 'routine_management';
  readonly description =
    "Create and edit routines: tasks that run unattended on a schedule (daily, weekly on chosen weekdays or monthly) and report to the user's inbox. Load it when the user wants something done for them regularly, such as a morning news summary (Routine, täglich, wöchentlich, jeden Morgen, automatisch).";

  constructor(
    private readonly assembleToolUseCase: AssembleToolUseCase,
    private readonly findManageableRoutinesUseCase: FindManageableRoutinesUseCase,
  ) {}

  async contribute(
    context: RunCapabilityContext,
  ): Promise<CapabilityContribution> {
    if (!context.model.canUseTools) return {};
    const routines = await this.findManageableRoutinesUseCase.execute();
    if (!routines) return {};
    const tools = await assembleTools(this.assembleToolUseCase, [
      ToolType.CREATE_ROUTINE,
    ]);
    if (routines.length > 0) {
      const summaries = new Map(routines.map((r) => [r.id, summarize(r)]));
      tools.push(
        ...(await assembleTools(
          this.assembleToolUseCase,
          [ToolType.EDIT_ROUTINE],
          summaries,
        )),
      );
    }
    return { tools };
  }
}

const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function summarize(routine: Routine): string {
  return `${JSON.stringify(routine.name)} (${describeSchedule(routine.schedule)}, internet_access ${describeInternet(routine)})`;
}

function describeSchedule(schedule: RoutineSchedule): string {
  switch (schedule.frequency) {
    case RoutineFrequency.DAILY:
      return `daily at ${schedule.time}`;
    case RoutineFrequency.WEEKLY:
      return `weekly on ${schedule.weekdays.map((day) => WEEKDAY_NAMES[day - 1]).join(', ')} (weekdays ${schedule.weekdays.join(', ')}) at ${schedule.time}`;
    case RoutineFrequency.MONTHLY:
      return schedule.monthDay === ROUTINE_LAST_MONTH_DAY
        ? `monthly on the last day (month_day "${ROUTINE_LAST_MONTH_DAY}") at ${schedule.time}`
        : `monthly on day ${schedule.monthDay} at ${schedule.time}`;
  }
}

function describeInternet(routine: Routine): string {
  switch (routine.internetAccess) {
    case RoutineInternetAccess.OFF:
      return 'off';
    case RoutineInternetAccess.ALL:
      return 'all';
    case RoutineInternetAccess.ALLOWLIST:
      return `allowlist, allowed_domains ${routine.allowedDomains.join(', ')}`;
  }
}
