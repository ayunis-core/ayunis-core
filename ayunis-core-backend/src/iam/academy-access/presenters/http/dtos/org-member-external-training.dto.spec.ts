import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CalendarDay } from 'src/common/types/calendar-day';
import { SetOrgMemberExternalTrainingDto } from './org-member-external-training.dto';

function parse(body: unknown) {
  const dto = plainToInstance(SetOrgMemberExternalTrainingDto, body);
  return { dto, errors: validate(dto) };
}

describe('SetOrgMemberExternalTrainingDto', () => {
  it('reads a day into a CalendarDay', async () => {
    const { dto, errors } = parse({ completedOn: '2026-03-15' });

    await expect(errors).resolves.toEqual([]);
    expect(dto.completedOn).toBeInstanceOf(CalendarDay);
    expect(dto.completedOn.toString()).toBe('2026-03-15');
  });

  it.each([
    ['a day that does not exist', { completedOn: '2026-02-30' }],
    ['a timestamp', { completedOn: '2026-03-15T10:00:00Z' }],
    ['null', { completedOn: null }],
    ['a missing day', {}],
    ['a number', { completedOn: 20260315 }],
  ])('rejects %s', async (_name, body) => {
    const errors = await parse(body).errors;

    expect(errors.map(({ property }) => property)).toEqual(['completedOn']);
  });
});
