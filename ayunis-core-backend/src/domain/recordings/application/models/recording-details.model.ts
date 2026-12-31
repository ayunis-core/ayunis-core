import type { RecordingAudio } from 'src/domain/recordings/application/models/recording-audio.model';
import type { Recording } from 'src/domain/recordings/domain/recording';
import type { RecordingSummary } from 'src/domain/recordings/domain/recording-summary.entity';

export interface RecordingDetails {
  recording: Recording;
  /** Null once the creator has been deleted. */
  creatorName: string | null;
  /** Null until an upload of the audio has completed. */
  audio: RecordingAudio | null;
  /**
   * The sets of minutes, the one created with the recording first, then in
   * creation order; none until the transcript is ready.
   */
  summaries: RecordingSummary[];
}
