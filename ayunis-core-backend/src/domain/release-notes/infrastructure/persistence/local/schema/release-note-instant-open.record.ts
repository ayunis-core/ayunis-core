import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import type { UUID } from 'crypto';
import { BaseRecord } from 'src/common/db/base-record';
import { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';
import { ReleaseNoteRecord } from './release-note.record';

/**
 * A release note was opened for a user right away; `createdAt` is when. Kept
 * apart from the read marks, because being opened right away does not read it.
 */
@Entity({ name: 'release_note_instant_opens' })
@Unique(['userId', 'releaseNoteId'])
export class ReleaseNoteInstantOpenRecord extends BaseRecord {
  @Column()
  userId: UUID;

  @ManyToOne(() => UserRecord, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: UserRecord;

  @Column()
  @Index()
  releaseNoteId: UUID;

  @ManyToOne(() => ReleaseNoteRecord, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'releaseNoteId' })
  releaseNote: ReleaseNoteRecord;
}
