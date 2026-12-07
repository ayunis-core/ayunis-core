import { Column, Entity, OneToMany } from 'typeorm';
import { BaseRecord } from 'src/common/db/base-record';
import { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';

@Entity({ name: 'orgs' })
export class OrgRecord extends BaseRecord {
  @Column()
  name: string;

  @Column({ default: false })
  archived: boolean;

  @Column({ default: false })
  hideIndividualUsage: boolean;

  @Column({ type: 'integer', default: 0 })
  sessionVersion: number;

  @Column({ type: 'timestamptz', nullable: true })
  setupCompletedAt: Date | null;

  @OneToMany(() => UserRecord, (user) => user.org, {
    cascade: true,
    nullable: false,
  })
  users: UserRecord[];
}
