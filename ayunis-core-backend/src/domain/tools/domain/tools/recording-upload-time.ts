// No `format: 'date-time'`: strict-mode providers reject it, so the times are
// checked by uploadTimeRange.
export const uploadTimeParameters = {
  uploadedFrom: {
    type: 'string' as const,
    description:
      'Only recordings uploaded at or after this ISO 8601 date-time, e.g. 2026-03-01T00:00:00+01:00. Omit unless the user asks about a time.',
  },
  uploadedTo: {
    type: 'string' as const,
    description:
      'Only recordings uploaded at or before this ISO 8601 date-time, e.g. 2026-03-31T23:59:59+02:00. Omit unless the user asks about a time.',
  },
};

export interface UploadTimeBounds {
  uploadedFrom?: Date;
  uploadedTo?: Date;
}

/** The upload time range of a recording tool's input; a reversed range is refused. */
export function uploadTimeRange(input: {
  uploadedFrom?: string;
  uploadedTo?: string;
}): UploadTimeBounds {
  const uploadedFrom = parseTime('uploadedFrom', input.uploadedFrom);
  const uploadedTo = endOfDateOnly(
    input.uploadedTo,
    parseTime('uploadedTo', input.uploadedTo),
  );
  if (uploadedFrom && uploadedTo && uploadedFrom > uploadedTo) {
    throw new Error("'uploadedFrom' must not be after 'uploadedTo'");
  }
  return { uploadedFrom, uploadedTo };
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// A date without a time parses as midnight UTC; as an upper bound it means
// the whole day, so it ends at the day's last millisecond.
function endOfDateOnly(
  value: string | undefined,
  time: Date | undefined,
): Date | undefined {
  if (!time || !value || !DATE_ONLY.test(value)) return time;
  return new Date(time.getTime() + 24 * 60 * 60 * 1000 - 1);
}

function parseTime(name: string, value: string | undefined): Date | undefined {
  if (value === undefined) return undefined;
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) {
    throw new Error(
      `'${name}' must be a valid ISO 8601 date-time (e.g. 2026-03-01T00:00:00Z), received '${value}'`,
    );
  }
  return time;
}
