import { describe, expect, it } from 'vitest';
import {
  TRAINING_IMPORT_MAX_ROWS,
  parseTrainingImportCsv,
  summarizeTrainingImport,
} from './external-training-import';

describe('parseTrainingImportCsv', () => {
  it('reads email and completed_on, whatever the column order or separator', () => {
    expect(
      parseTrainingImportCsv(
        'Name;Completed_On; EMAIL \nAnna;2026-03-15;anna@example.com\n\nBen;2026-03-16; ben@example.com \n',
      ),
    ).toEqual({
      rows: [
        { email: 'anna@example.com', completedOn: '2026-03-15' },
        { email: 'ben@example.com', completedOn: '2026-03-16' },
      ],
    });
  });

  it('reads a file saved with a byte order mark and quoted fields', () => {
    expect(
      parseTrainingImportCsv(
        `${String.fromCharCode(0xfeff)}"email","completed_on"\r\n"anna@example.com","2026-03-15"\r\n`,
      ),
    ).toEqual({
      rows: [{ email: 'anna@example.com', completedOn: '2026-03-15' }],
    });
  });

  it('refuses a file with a broken quote, which could shift values between columns', () => {
    expect(
      parseTrainingImportCsv(
        'email,completed_on\n"anna@example.com,2026-03-15\nben@example.com,2026-03-16\n',
      ),
    ).toEqual({ problem: 'malformed' });
  });

  it('keeps a row with a missing value for the import to report', () => {
    expect(
      parseTrainingImportCsv('email,completed_on\nanna@example.com,\n'),
    ).toEqual({ rows: [{ email: 'anna@example.com', completedOn: '' }] });
  });

  it.each([
    [
      'a file without the two columns',
      'mail,date\na@b.c,2026-03-15',
      'missingColumns',
    ],
    ['a file with only a header', 'email,completed_on\n', 'empty'],
    ['an empty file', '', 'missingColumns'],
    [
      'too many rows',
      `email,completed_on\n${'a@b.c,2026-03-15\n'.repeat(TRAINING_IMPORT_MAX_ROWS + 1)}`,
      'tooManyRows',
    ],
  ])('refuses %s', (_case, text, problem) => {
    expect(parseTrainingImportCsv(text)).toEqual({ problem });
  });
});

describe('summarizeTrainingImport', () => {
  it('counts what was applied and lists what was skipped, with its reason', () => {
    expect(
      summarizeTrainingImport([
        { email: 'a@example.com', outcome: 'imported' },
        { email: 'b@example.com', outcome: 'unchanged' },
        { email: 'c@example.com', outcome: 'not_found' },
        { email: 'd@example.com', outcome: 'imported' },
        { email: 'e@example.com', outcome: 'date_in_future' },
      ]),
    ).toEqual({
      imported: 2,
      unchanged: 1,
      skipped: [
        { email: 'c@example.com', outcome: 'not_found' },
        { email: 'e@example.com', outcome: 'date_in_future' },
      ],
    });
  });
});
