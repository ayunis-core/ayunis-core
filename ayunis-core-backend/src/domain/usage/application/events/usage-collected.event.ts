import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import type { Usage } from 'src/domain/usage/domain/usage.entity';

/**
 * The single "usage entry persisted" event, emitted only by
 * {@link CollectUsageUseCase} after the save, for every consumption kind.
 * Webhooks, metrics and budget alerts all subscribe to it, so listeners read
 * their own write and see the same entries regardless of the caller.
 */
export class UsageCollectedEvent {
  static readonly EVENT_NAME = 'usage.collected';

  constructor(
    public readonly usage: Usage,
    public readonly mode?: ModelMode | null,
  ) {}
}
