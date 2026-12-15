import { parse } from 'papaparse';
import { ExternalTrainingImportOutcome } from '@ayunis/api-client/schemas';
import type {
  ExternalTrainingImportResultDto,
  ExternalTrainingImportRowDto,
} from '@ayunis/api-client/schemas';

/** The backend's limit; a larger file is refused before it is sent. */
export const TRAINING_IMPORT_MAX_ROWS = 1000;

export type TrainingImportFileProblem =
  'malformed' | 'missingColumns' | 'empty' | 'tooManyRows';

export type ParsedTrainingImport =
  | { rows: ExternalTrainingImportRowDto[] }
  | { problem: TrainingImportFileProblem };

const EMAIL_COLUMN = 'email';
const DATE_COLUMN = 'completed_on';

/**
 * Reads the `email` and `completed_on` columns of an uploaded file. Only the
 * file's shape is judged here; whether a row's email and date are acceptable
 * is the import's answer, reported per row.
 */
export function parseTrainingImportCsv(text: string): ParsedTrainingImport {
  const { data, meta, errors } = parse<Record<string, string | undefined>>(
    text,
    {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (header) => header.trim().toLowerCase(),
    },
  );
  // An unclosed quote swallows separators and line breaks, so values can end
  // up under the wrong column or member.
  if (errors.some(({ type }) => type === 'Quotes')) {
    return { problem: 'malformed' };
  }
  const columns = meta.fields ?? [];
  if (!columns.includes(EMAIL_COLUMN) || !columns.includes(DATE_COLUMN)) {
    return { problem: 'missingColumns' };
  }
  if (data.length === 0) return { problem: 'empty' };
  if (data.length > TRAINING_IMPORT_MAX_ROWS) return { problem: 'tooManyRows' };
  return {
    rows: data.map((row) => ({
      email: (row[EMAIL_COLUMN] ?? '').trim(),
      completedOn: (row[DATE_COLUMN] ?? '').trim(),
    })),
  };
}

export interface TrainingImportSummary {
  imported: number;
  unchanged: number;
  skipped: ExternalTrainingImportResultDto[];
}

export function summarizeTrainingImport(
  results: readonly ExternalTrainingImportResultDto[],
): TrainingImportSummary {
  const count = (outcome: ExternalTrainingImportOutcome) =>
    results.filter((result) => result.outcome === outcome).length;
  return {
    imported: count(ExternalTrainingImportOutcome.imported),
    unchanged: count(ExternalTrainingImportOutcome.unchanged),
    skipped: results.filter(
      ({ outcome }) =>
        outcome !== ExternalTrainingImportOutcome.imported &&
        outcome !== ExternalTrainingImportOutcome.unchanged,
    ),
  };
}
