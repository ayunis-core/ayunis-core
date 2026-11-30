import { useEffect, useRef, useState } from 'react';
import {
  AdventCalendarDoorState,
  type AdventCalendarResponseDto,
} from '@ayunis/api-client/schemas';
import { todaysDoor } from '@/features/advent-calendar';
import type { AdventDoorDisplayState } from '@/pages/advent-calendar/model/door-display-state';
import { doorOpensAt } from '@/pages/advent-calendar/lib/door-countdown';
import { sparkleFrom } from '@/pages/advent-calendar/lib/door-sparkles';
import { useAdventClock } from '@/pages/advent-calendar/lib/useAdventClock';
import { boardPosition } from '@/pages/advent-calendar/lib/door-order';
import { AdventCalendarDoor } from './AdventCalendarDoor';

const DOOR_SPARKLE_MS = 320;
const CARD_MS = 1050;
const DOOR_HANDOVER_MS = 120;

interface AdventCalendarBoardProps {
  calendar: AdventCalendarResponseDto;
  receivedAt: number;
  effectsOn: boolean;
  selectedDoor?: number;
  displayState: (day: number) => AdventDoorDisplayState;
  onOpen: (day: number) => void;
  onDoorDue: () => void;
}

export function AdventCalendarBoard({
  calendar,
  receivedAt,
  effectsOn,
  selectedDoor,
  displayState,
  onOpen,
  onDoorDue,
}: Readonly<AdventCalendarBoardProps>) {
  const calendarNow = new Date(calendar.now);
  const lockedDays = calendar.doors
    .filter((door) => door.state === AdventCalendarDoorState.locked)
    .map((door) => door.day);
  const nextOpening =
    lockedDays.length > 0
      ? doorOpensAt(calendarNow.getTime(), Math.min(...lockedDays))
      : null;
  useAdventClock({
    serverNow: calendar.now,
    receivedAt,
    nextOpening,
    onDue: onDoorDue,
  });
  const today = todaysDoor(calendarNow);
  const todayState = today === null ? undefined : displayState(today);
  const highlightDay = todayState === 'openable' ? today : null;
  const tomorrowDay =
    today !== null && today < 24 && todayState !== 'openable'
      ? today + 1
      : null;
  const { openingDay, openDoor } = useDoorSwing(effectsOn, onOpen);

  return (
    <div className="advent-board-frame" data-testid="advent-calendar-scene">
      <div className="advent-board">
        {[...calendar.doors]
          .sort((a, b) => boardPosition(a.day) - boardPosition(b.day))
          .map((door) => (
            <AdventCalendarDoor
              key={door.day}
              day={door.day}
              state={displayState(door.day)}
              isToday={door.day === today}
              isNext={door.day === highlightDay && openingDay === null}
              isMissed={today !== null && door.day < today}
              isTomorrow={door.day === tomorrowDay}
              isOpening={
                effectsOn &&
                (door.day === openingDay || door.day === selectedDoor)
              }
              onOpen={openDoor}
            />
          ))}
      </div>
    </div>
  );
}

function useDoorSwing(effectsOn: boolean, onOpen: (day: number) => void) {
  const [openingDay, setOpeningDay] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const after = (ms: number, run: () => void) => {
    timers.current.push(setTimeout(run, ms));
  };

  const openDoor = (day: number, door: HTMLElement) => {
    if (!effectsOn || door.dataset.state === 'opened') {
      onOpen(day);
      return;
    }
    if (openingDay !== null) return;
    setOpeningDay(day);
    after(DOOR_SPARKLE_MS, () => sparkleFrom(door));
    after(CARD_MS, () => onOpen(day));
    after(CARD_MS + DOOR_HANDOVER_MS, () => setOpeningDay(null));
  };

  return { openingDay, openDoor };
}
