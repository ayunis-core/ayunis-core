import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import type { Usage } from 'src/domain/usage/domain/usage.entity';

/**
 * Domain event emitted by {@link CollectUsageUseCase} after a {@link Usage}
 * row has been successfully persisted, so downstream listeners (e.g. webhook
 * dispatchers) can react to it.
 */
export class UsageCollectedEvent {
  static readonly EVENT_NAME = 'usage.collected';

  constructor(
    public readonly usage: Usage,
    public readonly mode?: ModelMode | null,
  ) {}
}
