import { randomUUID } from 'crypto';
import { RecordingStatus } from 'src/domain/recordings/domain/recording-status.enum';
import { recordingSummary } from 'src/domain/recordings/testing/recording-summary.fixtures';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import type { RecordingAudio } from './recording-audio.model';
import { recordingStatusOf } from './recording-details.model';

describe(recordingStatusOf.name, () => {
  const audio = (sourceStatus: SourceStatus): RecordingAudio => ({
    sourceId: randomUUID(),
    fileName: 'sitzung.mp3',
    storageKey: null,
    sourceStatus,
    failureCode: null,
  });
  const summary = (status: RecordingSummaryStatus) =>
    recordingSummary({ status });
  const ready = summary(RecordingSummaryStatus.READY);
  const failed = summary(RecordingSummaryStatus.FAILED);

  it('reads as summarizing from the moment the transcript is ready while any of its minutes is queued or running, so the page keeps polling', () => {
    for (const writing of [
      RecordingSummaryStatus.PENDING,
      RecordingSummaryStatus.RUNNING,
    ]) {
      expect(
        recordingStatusOf({
          audio: audio(SourceStatus.READY),
          summaries: [ready, summary(writing), failed],
        }),
      ).toBe(RecordingStatus.SUMMARIZING);
    }
  });

  it('reads as ready once all its minutes are generated or failed, or it has none', () => {
    for (const summaries of [[ready, failed], [failed], []]) {
      expect(
        recordingStatusOf({ audio: audio(SourceStatus.READY), summaries }),
      ).toBe(RecordingStatus.READY);
    }
  });

  it('reads as transcribing or failed while the summary waits for a transcript that is not ready', () => {
    const waiting = summary(RecordingSummaryStatus.PENDING);
    expect(
      recordingStatusOf({
        audio: audio(SourceStatus.PROCESSING),
        summaries: [waiting],
      }),
    ).toBe(RecordingStatus.TRANSCRIBING);
    expect(
      recordingStatusOf({
        audio: audio(SourceStatus.FAILED),
        summaries: [waiting],
      }),
    ).toBe(RecordingStatus.FAILED);
  });
});
