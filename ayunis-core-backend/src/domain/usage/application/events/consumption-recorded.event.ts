import type { Usage } from 'src/domain/usage/domain/usage.entity';

/**
 * Emitted by {@link CollectUsageAsyncService} once a usage entry of any
 * consumption kind is persisted, so listeners (metrics, budget alerts) can
 * read their own writes.
 */
export class ConsumptionRecordedEvent {
  static readonly EVENT_NAME = 'usage.consumption-recorded';

  constructor(public readonly usage: Usage) {}
}
