import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdventDoorDisplayState } from '@/pages/advent-calendar/model/door-display-state';
import { AdventMotif } from './AdventMotif';
import { AdventPeeker } from './AdventPeeker';
import { AdventNextDoorSparkles } from './AdventDecor';
import { AdventBauble } from './AdventBauble';
import { AdventDoorTrim } from './AdventDoorTrim';

interface AdventCalendarDoorProps {
  day: number;
  state: AdventDoorDisplayState;
  isToday: boolean;
  isOpening: boolean;
  isNext: boolean;
  isMissed: boolean;
  isTomorrow: boolean;
  onOpen: (day: number, door: HTMLElement) => void;
}

export function AdventCalendarDoor({
  day,
  state,
  isToday,
  isOpening,
  isNext,
  isMissed,
  isTomorrow,
  onOpen,
}: Readonly<AdventCalendarDoorProps>) {
  const { t } = useTranslation('advent-calendar');
  const canOpen = state === 'openable' || state === 'opened';

  return (
    <button
      type="button"
      disabled={!canOpen}
      onClick={(event) => onOpen(day, event.currentTarget)}
      aria-label={t(`door.label.${state}`, { day })}
      aria-current={isToday ? 'date' : undefined}
      data-testid={`advent-calendar-door-${day}`}
      data-state={state}
      data-day={day}
      data-today={isToday}
      data-opening={isOpening}
      data-next={isNext}
      data-tomorrow={isTomorrow}
      data-missed={isMissed && state === 'openable'}
      className="advent-door"
      style={{ '--i': day } as CSSProperties}
    >
      <span className="advent-door__frame">
        {isNext && <AdventNextDoorSparkles />}
        {canOpen && (
          <span className="advent-door__inside">
            <AdventMotif day={day} className="advent-door__motif" />
          </span>
        )}
        <DoorLeaf
          day={day}
          state={state}
          pill={doorPill(state, isToday, isMissed, isTomorrow)}
          isNext={isNext}
        />
      </span>
    </button>
  );
}

type DoorPill = 'today' | 'catchUp' | 'tomorrow';

function doorPill(
  state: AdventDoorDisplayState,
  isToday: boolean,
  isMissed: boolean,
  isTomorrow: boolean,
): DoorPill | null {
  if (isToday) return 'today';
  if (isTomorrow) return 'tomorrow';
  if (isMissed && state === 'openable') return 'catchUp';
  return null;
}

interface DoorLeafProps {
  day: number;
  state: AdventDoorDisplayState;
  pill: DoorPill | null;
  isNext: boolean;
}

function DoorLeaf({ day, state, pill, isNext }: Readonly<DoorLeafProps>) {
  const { t } = useTranslation('advent-calendar');
  return (
    <span className="advent-door__leaf">
      {isNext && (
        <span aria-hidden className="advent-door__aura">
          <span className="advent-door__wave is-1" />
          <span className="advent-door__wave is-2" />
          <span className="advent-door__wave is-3" />
        </span>
      )}
      <span className="advent-door__number">{day}</span>
      <span className="advent-door__meta">
        {pill && (
          <span className="advent-door__pill" data-pill={pill}>
            {t(`door.${pill}`)}
          </span>
        )}
      </span>
      {state === 'openable' && pill !== 'today' && (
        <span aria-hidden className="advent-door__dot" />
      )}
      {day === 24 && <GiftBow />}
      <AdventPeeker day={day} still={state !== 'openable'} />
      <AdventBauble day={day} />
      <AdventDoorTrim day={day} plain={isNext} />
    </span>
  );
}

function GiftBow() {
  return (
    <svg aria-hidden viewBox="0 0 60 36" className="advent-gift-bow">
      <path d="M28 22 14 34l-2-8Z" className="advent-gift-bow__tail" />
      <path d="M32 22 46 34l2-8Z" className="advent-gift-bow__tail" />
      <path
        d="M30 20C22 4 6 2 8 14c1.4 7.6 13 8 22 6Z"
        className="advent-gift-bow__loop"
      />
      <path
        d="M30 20C38 4 54 2 52 14c-1.4 7.6-13 8-22 6Z"
        className="advent-gift-bow__loop"
      />
      <ellipse
        cx="30"
        cy="19.5"
        rx="5"
        ry="4.6"
        className="advent-gift-bow__knot"
      />
    </svg>
  );
}
