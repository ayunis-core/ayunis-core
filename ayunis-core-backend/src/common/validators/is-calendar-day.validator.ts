import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import type { ValidationArguments } from 'class-validator';
import { registerDecorator } from 'class-validator';
import { CalendarDay } from 'src/common/types/calendar-day';

function IsCalendarDayInstance(): PropertyDecorator {
  return function (object: object, propertyName: string | symbol) {
    registerDecorator({
      name: 'isCalendarDay',
      target: object.constructor,
      propertyName: String(propertyName),
      validator: {
        validate(value: unknown) {
          return value instanceof CalendarDay;
        },
        defaultMessage(args: ValidationArguments) {
          return `${args.property} must be a calendar day (YYYY-MM-DD)`;
        },
      },
    });
  };
}

/**
 * Reads a `YYYY-MM-DD` request value into a `CalendarDay`. Text that is not a
 * day stays as it is, so validation rejects it instead of the transform
 * hiding it.
 */
export function IsCalendarDay(): PropertyDecorator {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? (CalendarDay.parse(value) ?? value) : value,
    ),
    IsCalendarDayInstance(),
  );
}
