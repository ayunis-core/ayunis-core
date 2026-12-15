import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ImportOrgExternalTrainingDto } from './org-external-training-import.dto';

async function errorCount(body: unknown): Promise<number> {
  const dto = plainToInstance(ImportOrgExternalTrainingDto, body);
  return (await validate(dto, { whitelist: true })).length;
}

const row = { email: 'anna@example.com', completedOn: '2026-03-15' };

describe('ImportOrgExternalTrainingDto', () => {
  it.each([
    ['a date in another format', { ...row, completedOn: '15.03.2026' }],
    ['an overlong date text', { ...row, completedOn: '2'.repeat(500) }],
    ['an overlong email', { ...row, email: 'a'.repeat(500) }],
  ])(
    'accepts %s, which the import reports for that row only',
    async (_case, odd) => {
      expect(await errorCount({ rows: [row, odd] })).toBe(0);
    },
  );

  it.each([
    ['no rows', []],
    ['more than 1,000 rows', Array.from({ length: 1001 }, () => row)],
    ['an array as a row', [[]]],
    ['a row without an email', [{ completedOn: '2026-03-15' }]],
    ['a row without a date', [{ email: 'anna@example.com' }]],
    ['a date that is not text', [{ ...row, completedOn: 20260315 }]],
  ])('rejects %s', async (_case, rows) => {
    expect(await errorCount({ rows })).toBeGreaterThan(0);
  });
});
