import {
  aDoor,
  A_QUIZ,
  anImage,
} from 'src/domain/advent-calendar/testing/advent-calendar.fixtures';
import {
  openableDoorFor,
  type AdventCalendarAccess,
} from './advent-calendar-access';
import { AdventCalendarDoorState } from './advent-calendar-season';
import { buildAdventCalendarView } from './advent-calendar-view';

const user: AdventCalendarAccess = {
  now: new Date('2026-12-05T08:00:00+01:00'),
  visible: true,
  preview: false,
};
const superAdmin: AdventCalendarAccess = {
  now: new Date('2026-07-15T12:00:00+02:00'),
  visible: false,
  preview: true,
};

const openToday = aDoor({ day: 5, media: anImage() });
const lockedTomorrow = aDoor({ day: 6, media: anImage('tomorrow') });

describe('advent calendar view', () => {
  describe('for a user', () => {
    it('shows no door while the calendar is not visible', () => {
      const view = buildAdventCalendarView({ ...user, visible: false }, [
        openToday,
      ]);

      expect(view.doors).toEqual([]);
      expect(view.visible).toBe(false);
    });

    it('returns the content of an opened door and none of a locked one', () => {
      const view = buildAdventCalendarView(user, [openToday, lockedTomorrow]);

      expect(view.preview).toBe(false);
      expect(view.doors).toHaveLength(24);
      expect(view.doors[4]).toEqual({
        day: 5,
        state: AdventCalendarDoorState.OPENABLE,
        door: openToday,
      });
      expect(view.doors[5]).toEqual({
        day: 6,
        state: AdventCalendarDoorState.LOCKED,
        door: null,
      });
      expect(JSON.stringify(view.doors[5])).not.toContain(A_QUIZ.question);
    });

    it('marks a due door without content as empty', () => {
      const view = buildAdventCalendarView(user, []);

      expect(view.doors[0].state).toBe(AdventCalendarDoorState.EMPTY);
      expect(view.doors[0].door).toBeNull();
    });

    it("may not open a locked door, so its image isn't served", () => {
      expect(openableDoorFor(user, 6, lockedTomorrow)).toBeNull();
      expect(
        openableDoorFor({ ...user, visible: false }, 5, openToday),
      ).toBeNull();
    });
  });

  describe('for a super admin', () => {
    it('previews every door with content, out of season and switched off', () => {
      const view = buildAdventCalendarView(superAdmin, [lockedTomorrow]);

      expect(view.preview).toBe(true);
      expect(view.doors[5]).toEqual({
        day: 6,
        state: AdventCalendarDoorState.OPENABLE,
        door: lockedTomorrow,
      });
      expect(view.doors[0].state).toBe(AdventCalendarDoorState.LOCKED);
      expect(openableDoorFor(superAdmin, 6, lockedTomorrow)).toBe(
        lockedTomorrow,
      );
    });
  });
});
