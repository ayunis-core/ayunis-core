import type { Repository } from 'typeorm';
import type {
  AttachEnvironmentParams,
  AttachEnvironmentResult,
} from 'src/domain/threads/application/ports/threads.repository.port';
import { ThreadRecord } from 'src/domain/threads/infrastructure/persistence/local/schema/thread.record';
import { accessibleThread } from './personal-or-member-workspace';

/**
 * The condition on the current value makes concurrent attaches of different
 * environments serialize on the row: the second one re-evaluates it against
 * the first one's write and changes nothing. Only a failed attach reads
 * again, to tell a missing thread from one using another environment.
 */
export async function attachEnvironment(
  threadRepository: Repository<ThreadRecord>,
  params: AttachEnvironmentParams,
): Promise<AttachEnvironmentResult> {
  const where = accessibleThread(params.threadId, params.userId);
  const result = await threadRepository
    .createQueryBuilder()
    .update(ThreadRecord)
    .set({ environmentId: params.environmentId })
    .where(where)
    .andWhere(
      '(environment_id IS NULL OR environment_id = :attachedEnvironmentId)',
      { attachedEnvironmentId: params.environmentId },
    )
    .execute();
  if (result.affected) return 'attached';
  return (await threadRepository.exists({ where }))
    ? 'other_attached'
    : 'not_found';
}
