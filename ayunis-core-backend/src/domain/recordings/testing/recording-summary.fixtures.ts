import { randomUUID } from 'crypto';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import {
  RecordingSummary,
  type RecordingSummaryParams,
} from 'src/domain/recordings/domain/recording-summary.entity';

/** The built-in minutes requested with the recording's audio, queued by default. */
export function recordingSummary(
  overrides: Partial<RecordingSummaryParams> = {},
): RecordingSummary {
  return new RecordingSummary({
    id: randomUUID(),
    recordingId: randomUUID(),
    builtInTemplate: true,
    createdWithRecording: true,
    runId: randomUUID(),
    status: RecordingSummaryStatus.PENDING,
    triggeredByUserId: randomUUID(),
    createdAt: new Date('2026-11-12T10:00:00Z'),
    ...overrides,
  });
}
