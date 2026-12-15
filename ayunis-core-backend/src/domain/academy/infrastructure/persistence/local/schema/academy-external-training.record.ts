import { UUID } from 'crypto';
import { Column, Entity, ManyToOne, Unique } from 'typeorm';
import { BaseRecord } from 'src/common/db/base-record';
import { UserRecord } from 'src/iam/users/infrastructure/persistence/local/schema/user.record';

@Entity({ name: 'academy_external_trainings' })
@Unique('UQ_academy_external_trainings_userId', ['userId'])
export class AcademyExternalTrainingRecord extends BaseRecord {
  @Column()
  userId: UUID;

  @ManyToOne(() => UserRecord, { nullable: false, onDelete: 'CASCADE' })
  user: UserRecord;

  @Column({ nullable: false, type: 'timestamp' })
  completedAt: Date;

  @Column({ type: 'varchar', nullable: true })
  recordedByUserId: UUID | null;

  @ManyToOne(() => UserRecord, { nullable: true, onDelete: 'SET NULL' })
  recordedByUser: UserRecord | null;
}
