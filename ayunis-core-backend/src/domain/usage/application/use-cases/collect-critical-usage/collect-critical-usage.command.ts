import type { UUID } from 'crypto';
import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import type { RunUsageExecutionPath } from 'src/domain/usage/application/events/run-usage-collection.event';
import type { Consumption } from 'src/domain/usage/domain/consumptions/consumption';
import type { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import type { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';

export class CollectCriticalUsageCommand extends CollectUsageCommand {
  /** Set by run callers; reports the outcome as a `RunUsageCollectionEvent`. */
  public readonly executionPath?: RunUsageExecutionPath;

  constructor(params: {
    organizationId: UUID;
    attribution: Attribution;
    category: UsageCategory;
    consumption: Consumption;
    requestId?: UUID;
    mode?: ModelMode | null;
    executionPath?: RunUsageExecutionPath;
  }) {
    super(params);
    this.executionPath = params.executionPath;
  }
}
