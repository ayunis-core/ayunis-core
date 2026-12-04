import type { UUID } from 'crypto';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseRecord } from 'src/common/db/base-record';
import { RecordingRecord } from './recording.record';

/**
 * The name given to one speaker of a recording, keyed by the provider's
 * speaker label (`source_transcript_segments.speaker`). Speaker numbers are
 * derived from the transcript, so they are not stored.
 */
@Entity('recording_speaker_names')
@Unique(['recordingId', 'label'])
export class RecordingSpeakerNameRecord extends BaseRecord {
  @Column()
  recordingId: UUID;

  @ManyToOne(() => RecordingRecord, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'recordingId' })
  recording: RecordingRecord;

  @Column({ type: 'varchar' })
  label: string;

  @Column({ type: 'varchar' })
  name: string;

  /** Suggested by the AI and not saved by a person since. */
  @Column({ type: 'boolean', default: false })
  suggested: boolean;
}
