import type { UUID } from 'crypto';
import type { SpeakerName } from 'src/domain/recordings/application/models/recording-speaker.model';

export abstract class RecordingSpeakerNameRepository {
  /** The names of the recording's named speakers, by speaker label. */
  abstract findByRecordingId(
    recordingId: UUID,
  ): Promise<Map<string, SpeakerName>>;
  /** The names of each recording that has a named speaker, by recording id. */
  abstract findByRecordingIds(
    recordingIds: UUID[],
  ): Promise<Map<UUID, Map<string, SpeakerName>>>;
  /** A person's name for the speaker: replaces any name and is not suggested. */
  abstract setName(
    recordingId: UUID,
    label: string,
    name: string,
  ): Promise<void>;
  /**
   * Stores the AI's suggested names, by speaker label, for the speakers that
   * have no name yet; a stored name is never replaced.
   */
  abstract suggestNames(
    recordingId: UUID,
    names: Map<string, string>,
  ): Promise<void>;
  abstract clearName(recordingId: UUID, label: string): Promise<void>;
}
