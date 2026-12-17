import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { CalendarX } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@ayunis/ui/components/empty';
import type { AdventCalendarResponseDto } from '@ayunis/api-client/schemas';
import AppLayout from '@/layouts/app-layout';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { useMe } from '@/widgets/app-sidebar/api/useMe';
import {
  adventSeasonYear,
  clearAdventIntroRequest,
  isAdventIntroRequested,
  useAdventCalendar,
  useOpenedAdventDoors,
} from '@/features/advent-calendar';
import { doorDisplayState } from '@/pages/advent-calendar/model/door-display-state';
import { useReducedMotion } from '@/pages/advent-calendar/lib/useReducedMotion';
import { greetingName } from '@/pages/advent-calendar/lib/greeting-name';
import { AdventBackdrop } from './AdventBackdrop';
import { AdventForegroundSnow } from './AdventDecor';
import { AdventCalendarBoard } from './AdventCalendarBoard';
import { AdventCalendarDoorDialog } from './AdventCalendarDoorDialog';
import { AdventCalendarHero } from './AdventCalendarHero';
import { AdventSleighIntro } from './AdventSleighIntro';
import './advent-calendar.css';

interface AdventCalendarPageProps {
  door?: number;
}

export default function AdventCalendarPage({
  door,
}: Readonly<AdventCalendarPageProps>) {
  const { t } = useTranslation('advent-calendar');
  const { calendar, receivedAt, isShown, isLoading, error, refetch } =
    useAdventCalendar();
  const effectsOn = !useReducedMotion();

  let content = null;
  if (calendar && isShown) {
    content = (
      <AdventCalendar
        calendar={calendar}
        receivedAt={receivedAt}
        effectsOn={effectsOn}
        selectedDoor={door}
        onDoorDue={() => void refetch()}
      />
    );
  } else if (error) {
    content = (
      <CalendarMessage
        title={t('error.title')}
        action={
          <Button variant="outline" onClick={() => void refetch()}>
            {t('error.retry')}
          </Button>
        }
      />
    );
  } else if (!isLoading) {
    content = (
      <CalendarMessage
        title={t('notAvailable.title')}
        description={t('notAvailable.description')}
        testId="advent-calendar-not-available"
      />
    );
  }

  return (
    <AppLayout>
      <ContentAreaLayout
        fullWidth
        contentHeader={
          <ContentAreaHeader
            pageHeading={false}
            breadcrumbs={[{ label: t('page.title') }]}
          />
        }
        contentArea={content}
      />
    </AppLayout>
  );
}

interface AdventCalendarProps {
  calendar: AdventCalendarResponseDto;
  receivedAt: number;
  effectsOn: boolean;
  selectedDoor?: number;
  onDoorDue: () => void;
}

function AdventCalendar({
  calendar,
  receivedAt,
  effectsOn,
  selectedDoor,
  onDoorDue,
}: Readonly<AdventCalendarProps>) {
  const { user } = useMe();
  const now = new Date(calendar.now);
  const { openDoor, stateOf, selectDoor } = useDoorSelection(
    calendar,
    selectedDoor,
  );
  const { introRequested, introPlaying, finishIntro } =
    useSleighIntro(effectsOn);

  return (
    <div
      className="advent-calendar"
      data-effects={effectsOn ? 'on' : 'off'}
      data-intro={introRequested}
      data-testid="advent-calendar"
    >
      {introPlaying && <AdventSleighIntro onDone={finishIntro} />}
      <AdventBackdrop effectsOn={effectsOn} />
      <div aria-hidden className="advent-bottom-fade" />
      {effectsOn && <AdventForegroundSnow />}
      <div className="relative z-[1] mx-auto flex w-full max-w-[1080px] flex-col gap-10 px-2 pt-4 pb-16 sm:px-6 lg:px-10">
        <AdventCalendarHero now={now} firstName={greetingName(user?.name)} />
        <AdventCalendarBoard
          calendar={calendar}
          receivedAt={receivedAt}
          effectsOn={effectsOn}
          selectedDoor={openDoor?.day}
          displayState={stateOf}
          onOpen={selectDoor}
          onDoorDue={onDoorDue}
        />
      </div>
      <AdventCalendarDoorDialog
        door={
          openDoor?.content
            ? { day: openDoor.day, content: openDoor.content }
            : null
        }
        effectsOn={effectsOn}
        onClose={() => selectDoor(undefined)}
      />
    </div>
  );
}

function useSleighIntro(effectsOn: boolean) {
  const [introRequested] = useState(
    () => effectsOn && isAdventIntroRequested(),
  );
  const [introPlaying, setIntroPlaying] = useState(introRequested);
  useEffect(() => clearAdventIntroRequest(), []);
  const finishIntro = useCallback(() => setIntroPlaying(false), []);
  return { introRequested, introPlaying, finishIntro };
}

function useDoorSelection(
  calendar: AdventCalendarResponseDto,
  selectedDoor: number | undefined,
) {
  const navigate = useNavigate({ from: '/advent-calendar' });
  const { isOpened, markOpened } = useOpenedAdventDoors(
    adventSeasonYear(new Date(calendar.now)),
  );

  const openDoor = calendar.doors.find(
    (candidate) => candidate.day === selectedDoor && candidate.content,
  );
  const openDay = openDoor?.day;
  // A super admin's preview before the season must not use up their doors.
  const remembersOpened = calendar.visible;
  useEffect(() => {
    if (openDay !== undefined && remembersOpened) markOpened(openDay);
  }, [openDay, remembersOpened, markOpened]);

  const doors = calendar.doors.map((door) => ({
    day: door.day,
    state: doorDisplayState(door, isOpened),
  }));
  const stateOf = (day: number) =>
    doors.find((door) => door.day === day)?.state ?? 'locked';
  const selectDoor = (day: number | undefined) =>
    void navigate({ search: { door: day }, replace: true });

  return { openDoor, doors, stateOf, selectDoor };
}

interface CalendarMessageProps {
  title: string;
  description?: string;
  action?: ReactNode;
  testId?: string;
}

function CalendarMessage({
  title,
  description,
  action,
  testId,
}: Readonly<CalendarMessageProps>) {
  return (
    <Empty data-testid={testId}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CalendarX />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}
