import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import type { UUID } from 'crypto';
import { BaseRecord } from 'src/common/db/base-record';
import { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';

/**
 * A user has watched (or skipped) a release keynote; `createdAt` is when.
 * Keynotes live in the frontend code, so `keynoteKey` references nothing here.
 */
@Entity({ name: 'release_keynote_views' })
@Unique(['userId', 'keynoteKey'])
export class ReleaseKeynoteViewRecord extends BaseRecord {
  @Column()
  userId: UUID;

  @ManyToOne(() => UserRecord, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: UserRecord;

  @Column({ length: 64 })
  keynoteKey: string;
}
