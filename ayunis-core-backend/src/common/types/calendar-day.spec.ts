import { CalendarDay } from './calendar-day';

function day(text: string): CalendarDay {
  const parsed = CalendarDay.parse(text);
  if (!parsed) throw new Error(`${text} is not a calendar day`);
  return parsed;
}

describe('CalendarDay', () => {
  it.each([
    '2026-01-15',
    '2028-02-29',
    '2026-12-31',
    '0000-01-01',
    '0999-06-01',
    '9999-12-31',
  ])('reads %s', (text) => {
    expect(CalendarDay.parse(text)?.toString()).toBe(text);
  });

  it.each([
    '2026-02-30',
    '2027-02-29',
    '2026-13-01',
    '2026-00-10',
    '15.07.2026',
    '2026-7-15',
    '2026-07-15T00:00:00Z',
    ' 2026-07-15',
    '10000-01-01',
    '',
  ])('refuses %p', (text) => {
    expect(CalendarDay.parse(text)).toBeNull();
  });

  it.each([
    ['2026-01-15', 'Europe/Berlin', '2026-01-14T23:00:00.000Z'],
    ['2026-07-15', 'Europe/Berlin', '2026-07-14T22:00:00.000Z'],
    // Berlin changes clocks at 02:00 and 03:00 local time on these days.
    ['2026-03-29', 'Europe/Berlin', '2026-03-28T23:00:00.000Z'],
    ['2026-10-25', 'Europe/Berlin', '2026-10-24T22:00:00.000Z'],
    ['2028-02-29', 'Europe/Berlin', '2028-02-28T23:00:00.000Z'],
    ['2026-07-15', 'UTC', '2026-07-15T00:00:00.000Z'],
    ['2026-07-15', 'Pacific/Kiritimati', '2026-07-14T10:00:00.000Z'],
    ['2026-07-15', 'Etc/GMT+12', '2026-07-15T12:00:00.000Z'],
    ['2026-07-15', 'Australia/Lord_Howe', '2026-07-14T13:30:00.000Z'],
    // Clocks went from 00:00 straight to 01:00, so the day started at 01:00.
    ['2018-11-04', 'America/Sao_Paulo', '2018-11-04T03:00:00.000Z'],
  ])('starts %s in %s at %s', (text, timeZone, instant) => {
    expect(day(text).startIn(timeZone).toISOString()).toBe(instant);
  });

  it.each([
    ['2026-07-14T21:59:59.999Z', 'Europe/Berlin', '2026-07-14'],
    ['2026-07-14T22:00:00.000Z', 'Europe/Berlin', '2026-07-15'],
    ['2026-07-14T22:00:00.000Z', 'UTC', '2026-07-14'],
    ['2026-07-14T22:00:00.000Z', 'America/New_York', '2026-07-14'],
  ])('puts %s in %s on %s', (instant, timeZone, text) => {
    expect(CalendarDay.ofInstant(new Date(instant), timeZone).toString()).toBe(
      text,
    );
  });

  it.each(['Europe/Berlin', 'America/New_York', 'Australia/Lord_Howe'])(
    'reads the start of a day in %s back as the same day',
    (timeZone) => {
      for (const text of ['2026-01-15', '2026-03-29', '2026-10-25']) {
        const start = day(text).startIn(timeZone);
        expect(CalendarDay.ofInstant(start, timeZone).toString()).toBe(text);
        expect(
          CalendarDay.ofInstant(
            new Date(start.getTime() - 1),
            timeZone,
          ).toString(),
        ).not.toBe(text);
      }
    },
  );

  it.each([
    ['1000-01-01', 'UTC', '1000-01-01T00:00:00.000Z'],
    ['0999-06-01', 'UTC', '0999-06-01T00:00:00.000Z'],
    ['0000-01-01', 'UTC', '0000-01-01T00:00:00.000Z'],
    ['9999-12-31', 'UTC', '9999-12-31T00:00:00.000Z'],
    ['9999-12-31', 'Pacific/Kiritimati', '9999-12-30T10:00:00.000Z'],
    ['9999-12-31', 'America/New_York', '9999-12-31T05:00:00.000Z'],
  ])('starts %s in %s at %s, at the edge of the years', (text, zone, start) => {
    expect(day(text).startIn(zone).toISOString()).toBe(start);
  });

  it('names the day of an instant in the first millennium', () => {
    expect(
      CalendarDay.ofInstant(new Date('0999-06-01T00:00:00Z'), 'UTC').toString(),
    ).toBe('0999-06-01');
  });

  it.each(['-000001-12-31T23:59:59Z', '+010000-01-01T00:00:00Z'])(
    'refuses the instant %s outside years 0000-9999',
    (instant) => {
      expect(() => CalendarDay.ofInstant(new Date(instant), 'UTC')).toThrow(
        RangeError,
      );
    },
  );

  it('has no start for a day the time zone skipped', () => {
    // Samoa moved across the date line and never had 30 December 2011.
    expect(() => day('2011-12-30').startIn('Pacific/Apia')).toThrow(RangeError);
    expect(day('2011-12-31').startIn('Pacific/Apia').toISOString()).toBe(
      '2011-12-30T10:00:00.000Z',
    );
  });

  it('starts a day the time zone had twice at its first occurrence', () => {
    // Kwajalein moved back across the date line and repeated 30 September 1969.
    expect(day('1969-09-30').startIn('Pacific/Kwajalein').toISOString()).toBe(
      '1969-09-29T13:00:00.000Z',
    );
  });

  it('compares by day and serializes as the ISO day', () => {
    expect(day('2026-07-15').equals(day('2026-07-15'))).toBe(true);
    expect(day('2026-07-15').equals(day('2026-07-16'))).toBe(false);
    expect(JSON.stringify({ on: day('2026-07-15') })).toBe(
      '{"on":"2026-07-15"}',
    );
  });

  it('is told apart from another day by `toEqual`, also inside an object', () => {
    const day = CalendarDay.parse('2026-01-01');
    const other = CalendarDay.parse('2027-05-05');

    expect(day).toEqual(CalendarDay.parse('2026-01-01'));
    expect(day).not.toEqual(other);
    expect({ completedOn: day }).not.toEqual({ completedOn: other });
  });
});
