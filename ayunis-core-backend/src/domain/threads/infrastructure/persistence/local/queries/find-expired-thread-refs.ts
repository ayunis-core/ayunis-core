import type { Repository } from 'typeorm';
import type {
  ExpiredThreadRef,
  FindExpiredThreadRefsParams,
} from 'src/domain/threads/application/ports/threads.repository.port';
import type { ThreadRecord } from 'src/domain/threads/infrastructure/persistence/local/schema/thread.record';

export async function findExpiredThreadRefs(
  threadRepository: Repository<ThreadRecord>,
  params: FindExpiredThreadRefsParams,
): Promise<ExpiredThreadRef[]> {
  // Enforcement advances its offset past failed deletes. Stable ID ordering
  // prevents equal timestamps from skipping rows on subsequent batches.
  const rows = await threadRepository
    .createQueryBuilder('thread')
    .innerJoin('users', 'user', 'user.id = thread.userId')
    .select('thread.id', 'id')
    .addSelect('thread.userId', 'userId')
    .where('user.orgId = :orgId', { orgId: params.orgId })
    .andWhere(
      'COALESCE(thread.lastActivityAt, thread.createdAt) < :activeBefore',
      { activeBefore: params.activeBefore },
    )
    .orderBy('COALESCE(thread.lastActivityAt, thread.createdAt)', 'ASC')
    .addOrderBy('thread.id', 'ASC')
    .limit(params.limit)
    .offset(params.offset)
    .getRawMany<ExpiredThreadRef>();
  return rows.map((row) => ({ id: row.id, userId: row.userId }));
}
