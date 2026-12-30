import type { AdventCalendarDoor } from './advent-calendar-door.entity';
import { AdventCalendarDoorState, doorState } from './advent-calendar-season';

/** What the calendar shows the current caller right now. */
export interface AdventCalendarAccess {
  readonly now: Date;
  readonly visible: boolean;
  readonly preview: boolean;
}

/** Whether the caller sees any door at all. */
export function seesDoors(access: AdventCalendarAccess): boolean {
  return access.visible || access.preview;
}

/**
 * The state of a door for the caller. Super admins preview every door with
 * content; everyone else gets the unlock rule while the calendar is visible.
 */
export function doorStateFor(
  access: AdventCalendarAccess,
  day: number,
  door: AdventCalendarDoor | null,
): AdventCalendarDoorState {
  if (access.preview && door) return AdventCalendarDoorState.OPENABLE;
  if (!seesDoors(access)) return AdventCalendarDoorState.LOCKED;
  return doorState(access.now, day, door !== null);
}

/** The door, if the caller may open it; null otherwise. */
export function openableDoorFor(
  access: AdventCalendarAccess,
  day: number,
  door: AdventCalendarDoor | null,
): AdventCalendarDoor | null {
  return doorStateFor(access, day, door) === AdventCalendarDoorState.OPENABLE
    ? door
    : null;
}
