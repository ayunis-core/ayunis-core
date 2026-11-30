import type { UUID } from 'crypto';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { MessageRecord } from 'src/domain/messages/infrastructure/persistence/local/schema/message.record';
import { ThreadRecord } from './thread.record';

/**
 * Append-only; the newest row of a thread is its compaction.
 *
 * The two cascades are the whole invalidation rule. They rely on the thread's
 * history only shrinking from the end: the only message deletion is the
 * failed-run rollback, which deletes the newest messages, so a deleted message
 * at or before a cut takes the cut message with it. A feature that edits,
 * regenerates or branches history breaks that invariant and must delete the
 * thread's compactions itself, as editing a prompt does
 * (`deleteCoveringMessage`).
 */
@Entity({ name: 'thread_compactions' })
@Index(['threadId', 'createdAt'])
export class ThreadCompactionRecord {
  @PrimaryColumn({ type: 'varchar' })
  id: UUID;

  @Column({ name: 'thread_id', type: 'varchar' })
  threadId: UUID;

  @ManyToOne(() => ThreadRecord, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thread_id' })
  thread?: ThreadRecord;

  @Column({ type: 'text' })
  summary: string;

  @Index()
  @Column({ name: 'last_compacted_message_id', type: 'varchar' })
  lastCompactedMessageId: UUID;

  @ManyToOne(() => MessageRecord, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'last_compacted_message_id' })
  lastCompactedMessage?: MessageRecord;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
