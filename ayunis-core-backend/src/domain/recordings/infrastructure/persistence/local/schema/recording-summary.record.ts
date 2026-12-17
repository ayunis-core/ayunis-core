import type { UUID } from 'crypto';
import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseRecord } from 'src/common/db/base-record';
import { RecordingTemplateRecord } from 'src/domain/recording-templates/infrastructure/persistence/local/schema/recording-template.record';
import { ModelRecord } from 'src/domain/models/infrastructure/persistence/local-models/schema/model.record';
import { RecordingSummaryFailure } from 'src/domain/recordings/domain/recording-summary-failure.enum';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { UserRecord } from 'src/iam/users/infrastructure/persistence/local/schema/user.record';
import { RecordingRecord } from './recording.record';

@Entity('recording_summaries')
@Index(['recordingId'], { unique: true, where: '"builtInTemplate"' })
@Index(['recordingId'], { unique: true, where: '"createdWithRecording"' })
@Index(['recordingId', 'templateId'], { unique: true })
// Minutes from a stored template carry its copied name and instructions; the
// built-in template's are in code.
@Check(
  `("builtInTemplate" AND "templateId" IS NULL AND "templateName" IS NULL AND "templateInstructions" IS NULL) OR (NOT "builtInTemplate" AND "templateName" IS NOT NULL AND "templateInstructions" IS NOT NULL)`,
)
export class RecordingSummaryRecord extends BaseRecord {
  @Column()
  @Index()
  recordingId: UUID;

  @ManyToOne(() => RecordingRecord, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'recordingId' })
  recording: RecordingRecord;

  @Column({ default: false })
  builtInTemplate: boolean;

  @Column({ default: false })
  createdWithRecording: boolean;

  @Column({ type: 'varchar', nullable: true })
  @Index()
  templateId: UUID | null;

  @ManyToOne(() => RecordingTemplateRecord, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'templateId' })
  template: RecordingTemplateRecord | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  templateName: string | null;

  @Column({ type: 'text', nullable: true })
  templateInstructions: string | null;

  @Column({ type: 'uuid' })
  runId: UUID;

  @Column({ type: 'enum', enum: RecordingSummaryStatus })
  status: RecordingSummaryStatus;

  @Column({ type: 'varchar', nullable: true })
  @Index()
  triggeredByUserId: UUID | null;

  @ManyToOne(() => UserRecord, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'triggeredByUserId' })
  triggeredByUser: UserRecord | null;

  @Column({ type: 'text', nullable: true })
  content: string | null;

  @Column({ type: 'varchar', nullable: true })
  @Index()
  modelId: UUID | null;

  @ManyToOne(() => ModelRecord, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'modelId' })
  model: ModelRecord | null;

  @Column({ type: 'varchar', nullable: true })
  modelName: string | null;

  @Column({ type: 'timestamp', nullable: true })
  generatedAt: Date | null;

  @Column({ type: 'enum', enum: RecordingSummaryFailure, nullable: true })
  failure: RecordingSummaryFailure | null;
}
