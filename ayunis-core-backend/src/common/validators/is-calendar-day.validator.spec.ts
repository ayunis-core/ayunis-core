import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CalendarDay } from 'src/common/types/calendar-day';
import { IsCalendarDay } from './is-calendar-day.validator';

class Sample {
  @IsCalendarDay() on: unknown;
}

function read(on: unknown) {
  const sample = plainToInstance(Sample, { on });
  return { sample, errors: validateSync(sample) };
}

describe('IsCalendarDay', () => {
  it('reads a day into a CalendarDay', () => {
    const { sample, errors } = read('2026-03-15');

    expect(errors).toHaveLength(0);
    expect(sample.on).toEqual(CalendarDay.parse('2026-03-15'));
  });

  it.each([
    ['a day that does not exist', '2026-02-30'],
    ['a date-time', '2026-03-15T00:00:00Z'],
    ['another date format', '15.03.2026'],
    ['a timestamp', 1_793_000_000_000],
    ['null', null],
  ])('rejects %s', (_label, on) => {
    expect(read(on).errors).toHaveLength(1);
  });
});
