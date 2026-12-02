import type { UUID } from 'crypto';

export abstract class RecordingSpeakerNameRepository {
  /** The names of the recording's named speakers, by speaker label. */
  abstract findByRecordingId(recordingId: UUID): Promise<Map<string, string>>;
  /** The names of each recording that has a named speaker, by recording id. */
  abstract findByRecordingIds(
    recordingIds: UUID[],
  ): Promise<Map<UUID, Map<string, string>>>;
  abstract setName(
    recordingId: UUID,
    label: string,
    name: string,
  ): Promise<void>;
  abstract clearName(recordingId: UUID, label: string): Promise<void>;
}
