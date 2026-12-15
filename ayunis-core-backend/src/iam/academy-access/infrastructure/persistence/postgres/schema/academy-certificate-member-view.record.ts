import type { UUID } from 'crypto';
import { DataSource, ViewColumn, ViewEntity } from 'typeorm';
import { UserRecord } from 'src/iam/users/infrastructure/persistence/local/schema/user.record';
import { AcademyCompletionRecord } from 'src/domain/academy/infrastructure/persistence/local/schema/academy-completion.record';
import { AcademyExternalTrainingRecord } from 'src/domain/academy/infrastructure/persistence/local/schema/academy-external-training.record';

// `completedAt` and `isExternal` repeat `toAcademyCompletionView`: the newer of the
// two records counts, and a tie goes to the Academy completion.
@ViewEntity({
  name: 'academy_certificate_members',
  expression: (dataSource: DataSource) =>
    dataSource
      .createQueryBuilder()
      .select('member.id', 'userId')
      .addSelect('member.email', 'email')
      .addSelect('member.name', 'name')
      .addSelect('member.orgId', 'orgId')
      .addSelect(
        'GREATEST(completion.completedAt, training.completedAt)',
        'completedAt',
      )
      .addSelect(
        'training.completedAt IS NOT NULL AND (completion.completedAt IS NULL OR training.completedAt > completion.completedAt)',
        'isExternal',
      )
      .addSelect('completion.completedAt', 'academyCompletedAt')
      .addSelect('training.completedAt', 'externalTrainingCompletedAt')
      .from(UserRecord, 'member')
      .leftJoin(
        AcademyCompletionRecord,
        'completion',
        'completion.userId = member.id',
      )
      .leftJoin(
        AcademyExternalTrainingRecord,
        'training',
        'training.userId = member.id',
      ),
})
export class AcademyCertificateMemberView {
  @ViewColumn()
  userId: UUID;

  @ViewColumn()
  orgId: UUID;

  @ViewColumn()
  name: string;

  @ViewColumn()
  email: string;

  @ViewColumn()
  completedAt: Date | null;

  @ViewColumn()
  isExternal: boolean;

  @ViewColumn()
  academyCompletedAt: Date | null;

  @ViewColumn()
  externalTrainingCompletedAt: Date | null;
}
