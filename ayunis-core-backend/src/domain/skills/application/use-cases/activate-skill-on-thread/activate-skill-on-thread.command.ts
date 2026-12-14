import type { UUID } from 'crypto';
import type { Thread } from 'src/domain/threads/domain/thread.entity';

export class ActivateSkillOnThreadCommand {
  constructor(
    public readonly skillId: UUID,
    public readonly thread: Thread,
  ) {}
}
