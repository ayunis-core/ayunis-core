import {
  doorStateFor,
  openableDoorFor,
  seesDoors,
  type AdventCalendarAccess,
} from './advent-calendar-access';
import type { AdventCalendarDoor } from './advent-calendar-door.entity';
import type { AdventCalendarDoorState } from './advent-calendar-season';
import { ADVENT_CALENDAR_DOOR_COUNT } from './advent-calendar.constants';

export interface AdventCalendarDoorView {
  readonly day: number;
  readonly state: AdventCalendarDoorState;
  /** Set exactly when the door is openable for the caller. */
  readonly door: AdventCalendarDoor | null;
}

export interface AdventCalendarView {
  /** The switch is on and today is in season. */
  readonly visible: boolean;
  /** The caller is a super admin, who may open every door with content. */
  readonly preview: boolean;
  readonly now: Date;
  /** Empty when the calendar is neither visible nor previewed. */
  readonly doors: AdventCalendarDoorView[];
}

export function buildAdventCalendarView(
  access: AdventCalendarAccess,
  filled: readonly AdventCalendarDoor[],
): AdventCalendarView {
  const byDay = new Map(filled.map((door) => [door.day, door]));
  const doors: AdventCalendarDoorView[] = seesDoors(access)
    ? Array.from({ length: ADVENT_CALENDAR_DOOR_COUNT }, (_, index) => {
        const day = index + 1;
        const door = byDay.get(day) ?? null;
        return {
          day,
          state: doorStateFor(access, day, door),
          door: openableDoorFor(access, day, door),
        };
      })
    : [];
  return { ...access, doors };
}
